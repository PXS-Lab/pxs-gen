import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import {
  advancePlayback,
  buildFramePlan,
  buildIntegrationSnippet,
  computeDrawGeometry,
  computeInspectPoints,
  computeViewport,
  decodeBase64,
  decodeBase64Text,
  decodeIndices,
  decodeVfxAsset,
  defaultScaleForViewport,
  directionKeys,
  directionMirrorSource,
  frameIndexAt,
  MAX_STRIP_PIXELS,
  MAX_VIEWPORT_DIMENSION,
  renderFramePlan,
  resolveView,
  RigPlayer,
  vfxRefsForFrame,
} from '../src/ui/player.ts';
import type { CanvasFactory, CanvasLike, RigBundle, VfxAsset, VfxBank } from '../src/ui/player.ts';
import { SERVER_VERSION } from '../src/version.ts';
import { DARK_TOKENS, LIGHT_TOKENS, SHARED_TOKENS_CSS } from '../src/ui/tokens.ts';
import { iconSvg } from '../src/ui/icons.ts';
import {
  DICTIONARIES,
  actionDisplayName,
  createI18n,
  markUntranslated,
  paletteDisplayName,
  resolveLocale,
  rigDisplayTitle,
  translate,
} from '../src/ui/i18n.ts';
import type { Locale } from '../src/ui/i18n.ts';
import {
  JsonRpcBridge,
  buildUserMessagePayload,
  canSendChatMessage,
  isHostWritableContext,
  sanitizeIdentifier,
} from '../src/ui/bridge.ts';
import {
  STAGE_MATERIALS,
  applyStageToElement,
  computeShoeSoleBaseline,
  createStageModel,
  defaultStageMaterial,
  nextStageMaterial,
} from '../src/ui/stage.ts';
import { resolveShortcutAction } from '../src/ui/shortcuts.ts';
import {
  extractPaletteSwatches,
  pickSalientIndices,
  rgbToCss,
  rgbToHex,
} from '../src/ui/palette.ts';
import { buildCompassModel, renderCompassHtml, selectCompassDirection } from '../src/ui/compass.ts';
import { buildCapabilityGating, buildHeadgearGate } from '../src/ui/gating.ts';
import { computeThumbnailFit, renderRigThumbnailCanvas, renderRigThumbnailDataUrl } from '../src/ui/thumbs.ts';
import { buildCodeSnippets, buildRelativeRigPath, buildRigSourceRef, createCodeDrawer } from '../src/ui/code-drawer.ts';
import { buildDetailsModel, buildDetailsSpecs } from '../src/ui/details.ts';
import { buildRefineMessage, createRefineComposer } from '../src/ui/refine.ts';
import { MODULAR_RECIPE_SPECS, PIPELINE_SPECS, STARTER_DIRECTION_GROUPS, STARTER_TEMPLATE_SPECS } from '../src/ui/hub-data.ts';
import { createPlayController } from '../src/ui/play-controller.ts';
import { loadBuiltinVfxBank, loadRigSource, parseBuiltinRigRef } from '../src/rig-source.ts';
import { loadRig as loadRuntimeRig } from '../../runtime/src/loaders.ts';

const REPO_ROOT = resolve(fileURLToPath(new URL('../../../', import.meta.url)));
const BUNDLE_PATH = join(REPO_ROOT, 'scripts', 'pxs-mcp-studio.mjs');
const SIDE_CHIBI_RIG_PATH = join(REPO_ROOT, 'packages', 'pipeline', 'rigs', 'side_chibi_64_mvp', 'rig.json');
const COZY_PILOT_RIG_PATH = join(REPO_ROOT, 'packages', 'pipeline', 'rigs', 'cozy_48_pilot', 'rig.json');
const STUDIO_PILOT_RIG_PATH = join(REPO_ROOT, 'packages', 'pipeline', 'rigs', 'studio_64_pilot', 'rig.json');
const VFX_BANK_PATH = join(REPO_ROOT, 'packages', 'pipeline', 'vfx', 'vfx-bank.json');
const PREVIEW_CARD_URI = 'ui://pxs-gen/preview-card.html';
const STUDIO_URI = 'ui://pxs-gen/studio.html';
const FILE_VIEWER_URI = 'ui://pxs-gen/file-viewer.html';
const UI_MIME = 'text/html;profile=mcp-app';
const BASE_ONLY_RGB = [11, 3, 7] as const;
const OUTFIT_RGB = [16, 8, 15] as const;

function loadRig(path: string): RigBundle {
  return JSON.parse(readFileSync(path, 'utf8')) as RigBundle;
}

function base64OfBytes(bytes: number[]): string {
  return Buffer.from(bytes).toString('base64');
}

function base64OfText(text: string): string {
  return Buffer.from(text, 'utf8').toString('base64');
}

function rawSprite(width: number, height: number, values: number[], transparentIndex = 0) {
  return {
    width,
    height,
    transparentIndex,
    codec: 'raw-b64/1',
    indices: base64OfBytes(values),
  };
}

function createMemoryCanvasFactory(): { factory: CanvasFactory; canvases: Array<CanvasLike & { imageData?: ImageData }> } {
  const canvases: Array<CanvasLike & { imageData?: ImageData }> = [];
  const factory: CanvasFactory = (width, height) => {
    const canvas: CanvasLike & { imageData?: ImageData } = {
      width,
      height,
      getContext(type: '2d') {
        if (type !== '2d') return null;
        return {
          imageSmoothingEnabled: true,
          clearRect() {},
          drawImage() {},
          createImageData(w: number, h: number) {
            return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } as ImageData;
          },
          putImageData(image: ImageData) {
            canvas.imageData = image;
          },
        };
      },
    };
    canvases.push(canvas);
    return canvas;
  };
  return { factory, canvases };
}

function uniqueOpaqueRgb(imageData: ImageData | undefined): Set<string> {
  const colors = new Set<string>();
  if (!imageData) return colors;
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    colors.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
  }
  return colors;
}

function assertOutfitPixels(imageData: ImageData | undefined, label: string): void {
  const colors = uniqueOpaqueRgb(imageData);
  assert.ok(colors.size > 0, `${label}: expected opaque pixels in rendered frame`);
  assert.ok(
    colors.has(OUTFIT_RGB.join(',')),
    `${label}: expected outfit palette color ${OUTFIT_RGB.join(',')} in rendered frame, got ${[...colors].slice(0, 8).join(' | ')}`,
  );
  assert.ok(
    !colors.has(BASE_ONLY_RGB.join(',')),
    `${label}: base strip palette color ${BASE_ONLY_RGB.join(',')} must not appear when defaultOutfit frames render`,
  );
}

function imageSignature(imageData: ImageData | undefined): string {
  if (!imageData) return '';
  let hash = 2166136261;
  const data = imageData.data;
  for (let i = 0; i < data.length; i++) {
    hash ^= data[i]!;
    hash = Math.imul(hash, 16777619);
  }
  return String(hash >>> 0);
}

test('shared player decodes raw-b64/1 and rle-b64/1 indices', () => {
  const raw = decodeIndices({ codec: 'raw-b64/1', indices: base64OfBytes([1, 2, 3, 4]) }, 4);
  assert.deepEqual([...raw], [1, 2, 3, 4]);
  const rle = decodeIndices({ codec: 'rle-b64/1', indices: base64OfBytes([2, 1, 2, 3]) }, 4);
  assert.deepEqual([...rle], [1, 1, 3, 3]);
  assert.throws(() => decodeIndices({ codec: 'rle-b64/1', indices: base64OfBytes([0, 1]) }, 2), /zero run/);
  assert.throws(() => decodeIndices({ codec: 'rle-b64/1', indices: base64OfBytes([5, 1]) }, 2), /overrun/);
  assert.throws(() => decodeIndices({ codec: 'rle-b64/1', indices: base64OfBytes([1, 1]) }, 2), /length mismatch/);
  assert.throws(() => decodeIndices({ codec: 'gzip/1', indices: base64OfBytes([1]) }, 1), /Unsupported indices codec/);
  assert.throws(() => decodeIndices({ codec: 'raw-b64/1', indices: base64OfBytes([1]) }, 2), /raw-b64\/1 length mismatch/);
});

test('shared player applies defaultOutfit, direction strips, and outfit-level LUT precedence', () => {
  const rig = loadRig(SIDE_CHIBI_RIG_PATH);
  const idle = rig.actions!.idle!;
  const outfit = idle.outfits!.adventurer_tunic!;
  const plan = buildFramePlan(rig);
  assert.equal(plan.actionName, 'idle');
  assert.equal(plan.directionKey, null);
  assert.equal(plan.outfit, 'adventurer_tunic');
  assert.equal(plan.composition, 'complete');
  assert.equal(plan.source, 'outfit');
  assert.equal(plan.frameCount, 4);
  assert.deepEqual(plan.frames[0]!.layers.map((layer) => layer.kind), ['outfit']);
  assert.deepEqual(plan.frames[0]!.layers[0]!.palette, outfit.luts!.original);
  assert.notDeepEqual(plan.frames[0]!.layers[0]!.palette, idle.strip!.luts!.original);

  const ember = buildFramePlan(rig, { lutName: 'ember' });
  assert.deepEqual(ember.frames[0]!.layers[0]!.palette, outfit.luts!.ember);
  assert.notDeepEqual(ember.frames[0]!.layers[0]!.palette, idle.strip!.luts!.ember);

  // Outfit-level LUTs win over strip-level LUTs; missing outfit LUT falls back to the strip LUT.
  const mutated = JSON.parse(JSON.stringify(rig)) as RigBundle;
  mutated.actions!.idle!.outfits!.adventurer_tunic!.luts!.original = [[1, 2, 3]];
  mutated.actions!.idle!.strip!.luts!.original = [[9, 9, 9]];
  delete mutated.actions!.idle!.outfits!.adventurer_tunic!.luts!.ember;
  mutated.actions!.idle!.strip!.luts!.ember = [[7, 7, 7]];
  assert.deepEqual(buildFramePlan(mutated).frames[0]!.layers[0]!.palette, [[1, 2, 3]]);
  assert.deepEqual(buildFramePlan(mutated, { lutName: 'ember' }).frames[0]!.layers[0]!.palette, [[7, 7, 7]]);

  // Explicit base skips the outfit.
  const basePlan = buildFramePlan(rig, { outfitName: 'base' });
  assert.equal(basePlan.outfit, '');
  assert.equal(basePlan.source, 'base');
  assert.deepEqual(basePlan.frames[0]!.layers.map((layer) => layer.kind), ['base']);

  // Direction-based rig resolves direction strips and its default outfit.
  const cozy = loadRig(COZY_PILOT_RIG_PATH);
  const cozyPlan = buildFramePlan(cozy, { actionName: 'walk', directionName: 'E' });
  assert.equal(cozyPlan.directionKey, 'E');
  assert.equal(cozyPlan.outfit, 'cozy_tunic');
  assert.equal(cozyPlan.source, 'outfit');
  assert.deepEqual(cozyPlan.frames[0]!.layers[0]!.palette, cozy.actions!.walk!.directions!.E!.outfits!.cozy_tunic!.luts!.original);
});

test('shared player composites layered base, outfit, and hair layers with outfit LUT precedence', () => {
  const rig: RigBundle = {
    schemaVersion: 'pxs-rig-character/1',
    id: 'layered_test',
    cell: 2,
    viewport: { width: 2, height: 2, baseOffsetY: 0 },
    outfits: { tunic: { id: 'tunic', label: 'Tunic' } },
    defaultOutfit: 'tunic',
    actions: {
      idle: {
        id: 'idle',
        frameDurationMs: 100,
        loop: true,
        strip: {
          ...rawSprite(2, 2, [1, 1, 0, 0]),
          palette: [[0, 0, 0], [10, 20, 30]],
          luts: { original: [[0, 0, 0], [10, 20, 30]] },
        },
        outfits: {
          tunic: {
            transparentIndex: 0,
            palette: [[0, 0, 0], [1, 1, 1]],
            luts: { original: [[0, 0, 0], [100, 0, 0]] },
            frames: [rawSprite(2, 2, [1, 0, 0, 0])],
          },
        },
        hairLayers: {
          transparentIndex: 0,
          palette: [[0, 0, 0], [2, 2, 2]],
          luts: { original: [[0, 0, 0], [0, 255, 0]] },
          frames: [{ frame: 1, hair_top: rawSprite(2, 2, [0, 1, 0, 0]) }],
        },
      },
    },
  };
  const plan = buildFramePlan(rig);
  assert.equal(plan.composition, 'layered');
  assert.equal(plan.source, 'composite');
  assert.equal(plan.outfit, 'tunic');
  assert.deepEqual(plan.frames[0]!.layers.map((layer) => layer.kind), ['base', 'outfit', 'hair_top']);
  assert.deepEqual(plan.frames[0]!.layers[0]!.palette, [[0, 0, 0], [10, 20, 30]]);
  assert.deepEqual(plan.frames[0]!.layers[1]!.palette, [[0, 0, 0], [100, 0, 0]]);
  assert.deepEqual(plan.frames[0]!.layers[2]!.palette, [[0, 0, 0], [0, 255, 0]]);

  const { factory, canvases } = createMemoryCanvasFactory();
  renderFramePlan(plan, factory);
  const data = canvases[0]!.imageData!.data;
  assert.deepEqual([...data.slice(0, 4)], [100, 0, 0, 255], 'outfit layer overrides base at (0,0)');
  assert.deepEqual([...data.slice(4, 8)], [0, 255, 0, 255], 'hair_top layer overrides base at (1,0)');
  assert.equal(data[11], 0, 'transparent pixel stays empty');
});

test('shared player decodes VFX assets, resolves overlay refs, and builds integration snippets', () => {
  const bank = JSON.parse(readFileSync(VFX_BANK_PATH, 'utf8')) as VfxBank;
  const asset = bank.assets!.vfx_slash_arc as VfxAsset;
  const { factory, canvases } = createMemoryCanvasFactory();
  const decoded = decodeVfxAsset(asset, 'original', factory);
  assert.equal(decoded.id, 'vfx_slash_arc');
  assert.equal(decoded.cell, 32);
  assert.equal(decoded.frameCount, 4);
  assert.equal(decoded.frames.length, 4);
  assert.equal(decoded.frameDuration, 70);
  assert.equal(decoded.loop, true);
  assert.ok(canvases.every((canvas) => uniqueOpaqueRgb(canvas.imageData).size > 0));

  const rig = loadRig(SIDE_CHIBI_RIG_PATH);
  const run = rig.actions!.run!;
  assert.equal(vfxRefsForFrame(run, 1).length, 2);
  assert.equal(vfxRefsForFrame(run, 9).length, 0);

  const snippet = buildIntegrationSnippet({
    id: 'side_chibi_64_mvp',
    action: 'run',
    direction: 'E',
    palette: 'ember',
    outfit: 'adventurer_tunic',
    scale: 4,
    src: '/rigs/side_chibi_64_mvp.json',
  });
  assert.equal(
    snippet.html,
    '<pxs-rig id="pxs-rig-side_chibi_64_mvp" src="/rigs/side_chibi_64_mvp.json" action="run" direction="E" palette="ember" outfit="adventurer_tunic" scale="4"></pxs-rig>',
  );
  assert.match(snippet.js, /import \{ loadRig, mountRig \} from 'pxs-gen';/);
  assert.match(snippet.js, /loadRig\("\/rigs\/side_chibi_64_mvp\.json"\)/);
  assert.match(snippet.js, /mountRig\(canvas, bundle, \{ action: "run", direction: "E", palette: "ember", outfit: "adventurer_tunic", scale: 4 \}\);/);

  const viewport = computeViewport(rig);
  assert.deepEqual(viewport, { viewportW: 64, viewportH: 80, offsetY: 14 });
  assert.equal(defaultScaleForViewport(viewport.viewportW, viewport.viewportH, 240, 6), 3);
  const geometry = computeDrawGeometry(64, 80, 14, 3, 64, 64);
  assert.equal(geometry.canvasW, 192);
  assert.equal(geometry.canvasH, 240);
  assert.equal(geometry.drawX, 0);
  assert.equal(geometry.drawY, 42);
  assert.equal(geometry.drawW, 192);
  assert.equal(geometry.drawH, 192);

  assert.equal(frameIndexAt(450, 180, 4, true), 2);
  assert.equal(frameIndexAt(1000, 180, 4, false), 3);
  assert.deepEqual(advancePlayback(700, 100, 180, 4, false, true), { elapsed: 540, playing: false });
  assert.deepEqual(advancePlayback(100, 50, 180, 4, true, true), { elapsed: 150, playing: true });
});

// ---------------------------------------------------------------------------
// Behaviour harness: run the built UI scripts in a vm with a stubbed DOM/canvas/host.
// ---------------------------------------------------------------------------

interface RpcResponse {
  jsonrpc?: string;
  id?: number | string | null;
  result?: unknown;
  error?: { code: number; message: string };
}

interface ResourceContents {
  text?: string;
}

function startResourceClient(): {
  request: (method: string, params?: unknown) => Promise<RpcResponse>;
  close: () => Promise<void>;
} {
  const child = spawn(process.execPath, [BUNDLE_PATH], { cwd: REPO_ROOT, stdio: ['pipe', 'pipe', 'pipe'] });
  let buffer = '';
  let nextId = 1;
  const pending = new Map<number, { resolve: (value: RpcResponse) => void; reject: (error: Error) => void }>();
  child.stdout.on('data', (chunk) => {
    buffer += String(chunk);
    let newline = buffer.indexOf('\n');
    while (newline !== -1) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (line.length > 0) {
        const message = JSON.parse(line) as RpcResponse;
        if (typeof message.id === 'number' && pending.has(message.id)) {
          const entry = pending.get(message.id)!;
          pending.delete(message.id);
          entry.resolve(message);
        }
      }
      newline = buffer.indexOf('\n');
    }
  });
  child.on('exit', () => {
    for (const entry of pending.values()) entry.reject(new Error('server exited early'));
    pending.clear();
  });
  function request(method: string, params?: unknown): Promise<RpcResponse> {
    const id = nextId++;
    return new Promise((resolvePromise, rejectPromise) => {
      pending.set(id, { resolve: resolvePromise, reject: rejectPromise });
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });
  }
  async function close(): Promise<void> {
    child.stdin.end();
    if (child.exitCode === null) {
      child.kill();
      await new Promise<void>((resolvePromise) => child.once('exit', () => resolvePromise()));
    }
  }
  return { request, close };
}

let viewsPromise: Promise<{ previewCard: string; studio: string; fileViewer: string }> | null = null;

async function loadViews(): Promise<{ previewCard: string; studio: string; fileViewer: string }> {
  if (!viewsPromise) {
    viewsPromise = (async () => {
      const client = startResourceClient();
      try {
        await client.request('initialize', {
          protocolVersion: '2025-11-25',
          capabilities: { extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: [UI_MIME] } } },
          clientInfo: { name: 'ui-behavior-test', version: '1.0.0' },
        });
        const read = async (uri: string): Promise<string> => {
          const response = await client.request('resources/read', { uri });
          assert.equal(response.error, undefined, `resources/read ${uri} failed`);
          const result = response.result;
          assert.ok(result !== null && typeof result === 'object' && 'contents' in result, 'expected resource contents');
          const contents: unknown = result.contents;
          assert.ok(Array.isArray(contents) && contents.length === 1);
          const content = contents[0] as ResourceContents | null;
          assert.ok(content && typeof content.text === 'string');
          return content.text;
        };
        return {
          previewCard: await read(PREVIEW_CARD_URI),
          studio: await read(STUDIO_URI),
          fileViewer: await read(FILE_VIEWER_URI),
        };
      } finally {
        await client.close();
      }
    })();
  }
  return viewsPromise;
}

class StubClassList {
  private readonly names = new Set<string>();
  toggle(name: string, force?: boolean): boolean {
    const add = force === undefined ? !this.names.has(name) : Boolean(force);
    if (add) this.names.add(name);
    else this.names.delete(name);
    return add;
  }
  add(...names: string[]): void {
    for (const name of names) this.names.add(name);
  }
  remove(...names: string[]): void {
    for (const name of names) this.names.delete(name);
  }
  contains(name: string): boolean {
    return this.names.has(name);
  }
}

interface StubContext {
  imageSmoothingEnabled: boolean;
  clearRect: () => void;
  drawImage: (source: StubElement, dx: number, dy: number, dw: number, dh: number) => void;
  createImageData: (width: number, height: number) => ImageData;
  getImageData: (sx: number, sy: number, sw: number, sh: number) => ImageData;
  putImageData: (image: ImageData) => void;
  save: () => void;
  restore: () => void;
  translate: (x: number, y: number) => void;
  scale: (x: number, y: number) => void;
}

class StubElement {
  tagName: string;
  id: string;
  children: StubElement[] = [];
  listeners = new Map<string, Array<(event: unknown) => void>>();
  textContent = '';
  value = '';
  disabled = false;
  hidden = false;
  checked = false;
  width = 0;
  height = 0;
  title = '';
  lang = '';
  parentNode: StubElement | null = null;
  className = '';
  type = '';
  dataset: Record<string, string> = {};
  attributes: Record<string, string> = {};
  style: Record<string, string> & { setProperty: (name: string, value: string) => void };
  classList = new StubClassList();
  scrollWidth = 360;
  scrollHeight = 240;
  draws: Array<{ source: StubElement; dx: number; dy: number, dw: number; dh: number }> = [];
  ops: string[] = [];
  lastSource: StubElement | null = null;
  imageData: ImageData | null = null;
  href = '';
  download = '';
  onClick: (() => void) | null = null;
  private ctx: StubContext | null = null;

  constructor(tag: string, id = '') {
    this.tagName = tag.toUpperCase();
    this.id = id;
    const store: Record<string, string> = {};
    this.style = Object.assign(store, {
      setProperty: (name: string, value: string) => {
        store[name] = String(value);
      },
    });
  }

  setAttribute(name: string, value: string): void {
    const text = String(value);
    this.attributes[name] = text;
    if (name.startsWith('data-')) {
      const prop = name.slice(5).replace(/-([a-z])/g, (_m, c: string) => c.toUpperCase());
      this.dataset[prop] = text;
    }
    if (name === 'title') this.title = text;
  }

  getAttribute(name: string): string | null {
    return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name]! : null;
  }

  removeAttribute(name: string): void {
    delete this.attributes[name];
  }

  focus(): void {}

  click(): void {
    if (this.onClick) this.onClick();
    this.dispatch('click', {});
  }

  remove(): void {
    if (this.parentNode) {
      const idx = this.parentNode.children.indexOf(this);
      if (idx !== -1) this.parentNode.children.splice(idx, 1);
      this.parentNode = null;
    }
  }

  addEventListener(type: string, listener: (event: unknown) => void): void {
    const list = this.listeners.get(type) || [];
    list.push(listener);
    this.listeners.set(type, list);
  }

  dispatch(type: string, event: unknown = {}): void {
    for (const listener of this.listeners.get(type) || []) listener(event);
  }

  appendChild(child: StubElement): StubElement {
    child.parentNode = this;
    this.children.push(child);
    return child;
  }

  replaceChild(newChild: StubElement, oldChild: StubElement): StubElement {
    const index = this.children.indexOf(oldChild);
    if (index !== -1) {
      this.children[index] = newChild;
      newChild.parentNode = this;
      oldChild.parentNode = null;
    }
    return oldChild;
  }

  replaceChildren(...nodes: StubElement[]): void {
    for (const child of this.children) child.parentNode = null;
    for (const node of nodes) node.parentNode = this;
    this.children = nodes;
  }

  getBoundingClientRect(): { width: number; height: number } {
    return { width: 360, height: 240 };
  }

  getContext(type: string): StubContext | null {
    if (type !== '2d') return null;
    if (!this.ctx) {
      const canvas = this;
      this.ctx = {
        imageSmoothingEnabled: true,
        clearRect() {},
        drawImage(source: StubElement, dx: number, dy: number, dw: number, dh: number) {
          canvas.draws.push({ source, dx, dy, dw, dh });
          canvas.lastSource = source;
        },
        createImageData(width: number, height: number) {
          return { width, height, data: new Uint8ClampedArray(width * height * 4) } as ImageData;
        },
        getImageData(sx: number, sy: number, sw: number, sh: number) {
          const out = new Uint8ClampedArray(sw * sh * 4);
          const src = canvas.imageData;
          if (src) {
            for (let y = 0; y < sh; y++) {
              for (let x = 0; x < sw; x++) {
                const sIdx = ((sy + y) * src.width + (sx + x)) * 4;
                const dIdx = (y * sw + x) * 4;
                out[dIdx] = src.data[sIdx] ?? 0;
                out[dIdx + 1] = src.data[sIdx + 1] ?? 0;
                out[dIdx + 2] = src.data[sIdx + 2] ?? 0;
                out[dIdx + 3] = src.data[sIdx + 3] ?? 0;
              }
            }
          }
          return { width: sw, height: sh, data: out } as ImageData;
        },
        putImageData(image: ImageData) {
          canvas.imageData = image;
        },
        save() {
          canvas.ops.push('save');
        },
        restore() {
          canvas.ops.push('restore');
        },
        translate(x: number, y: number) {
          canvas.ops.push(`translate:${x},${y}`);
        },
        scale(x: number, y: number) {
          canvas.ops.push(`scale:${x},${y}`);
        },
      };
    }
    return this.ctx;
  }
}

interface HarnessHostOptions {
  hostCapabilities?: unknown;
  hostContext?: unknown;
  rig?: RigBundle;
  builtinRigs?: Array<Record<string, unknown>>;
  workspaceRigs?: Array<Record<string, unknown>>;
  fileBlob?: string;
  source?: Record<string, unknown>;
  navigatorLanguage?: string;
  navigatorLanguages?: string[];
  holdRequest?: (method: string, params: Record<string, unknown>) => boolean;
  onRequest?: (method: string, params: Record<string, unknown>) => { result?: unknown; error?: { code: number; message: string } } | undefined;
  innerWidth?: number;
}

interface PostedMessage {
  jsonrpc?: unknown;
  id?: unknown;
  method?: unknown;
  params?: unknown;
}

interface Harness {
  elements: Map<string, StubElement>;
  posted: Array<{ message: PostedMessage; at: number }>;
  requests: Array<{ method: string; params: Record<string, unknown> }>;
  clipboard: string[];
  downloads: Array<{ href: string; download: string }>;
  scriptStartedAt: number;
  deliver: (data: unknown) => void;
  dispatchKey: (key: string, init?: Record<string, unknown>) => void;
  dispatchResize: (width?: number) => void;
  dispatchWindow: (type: string, event?: Record<string, unknown>) => void;
  flush: () => Promise<void>;
  flushRaf: (steps?: number) => void;
  flushTimers: (maxMs?: number) => number[];
  rafPending: () => number;
  context: vm.Context;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    const record: Record<string, unknown> = value as Record<string, unknown>;
    return record;
  }
  return {};
}

async function runView(html: string, options: HarnessHostOptions = {}): Promise<Harness> {
  const elements = new Map<string, StubElement>();
  const markupOnly = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
  const voidTags: Record<string, true> = { meta: true, link: true, input: true, br: true, hr: true, img: true, source: true, area: true, base: true, col: true, embed: true, param: true, track: true, wbr: true };
  const stack: StubElement[] = [new StubElement('root')];
  const tagRe = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g;
  let tagMatch: RegExpExecArray | null;
  while ((tagMatch = tagRe.exec(markupOnly))) {
    const closing = tagMatch[1] === '/';
    const tag = tagMatch[2]!.toLowerCase();
    if (closing) {
      for (let i = stack.length - 1; i >= 1; i--) {
        if (stack[i]!.tagName === tag.toUpperCase()) {
          stack.length = i;
          break;
        }
      }
      continue;
    }
    const attrs = tagMatch[3] || '';
    const idMatch = attrs.match(/\sid="([^"]+)"/);
    const element = new StubElement(tag, idMatch ? idMatch[1]! : '');
    if (/\shidden(?:\s|=|\/|$)/.test(attrs)) element.hidden = true;
    if (/\sdisabled(?:\s|=|\/|$)/.test(attrs)) element.disabled = true;
    stack[stack.length - 1]!.appendChild(element);
    if (idMatch) elements.set(idMatch[1]!, element);
    if (!voidTags[tag] && !attrs.trimEnd().endsWith('/')) stack.push(element);
  }

  const downloads: Array<{ href: string; download: string }> = [];
  const document = {
    documentElement: new StubElement('html'),
    body: new StubElement('body'),
    getElementById(id: string): StubElement | null {
      return elements.get(id) || null;
    },
    createElement(tag: string): StubElement {
      const el = new StubElement(tag);
      if (tag.toLowerCase() === 'a') {
        el.onClick = () => {
          downloads.push({ href: el.href, download: el.download });
        };
      }
      return el;
    },
  };

  const posted: Array<{ message: PostedMessage; at: number }> = [];
  const requests: Array<{ method: string; params: Record<string, unknown> }> = [];
  const messageListeners: Array<(event: { data: unknown }) => void> = [];
  const keyListeners: Array<(event: Record<string, unknown>) => void> = [];
  const resizeListeners: Array<() => void> = [];
  const windowListeners = new Map<string, Array<(event: Record<string, unknown>) => void>>();

  function dispatchWindow(type: string, event: Record<string, unknown> = {}): void {
    const list = windowListeners.get(type) || [];
    for (const listener of list) listener(event);
  }

  function deliver(data: unknown): void {
    for (const listener of messageListeners) listener({ data });
  }

  function dispatchKey(key: string, init: Record<string, unknown> = {}): void {
    const event: Record<string, unknown> = {
      key,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      target: null,
      preventDefault() {},
      ...init,
    };
    for (const listener of keyListeners) listener(event);
  }

  function dispatchResize(width?: number): void {
    if (typeof width === 'number') windowObj.innerWidth = width;
    for (const listener of resizeListeners) listener();
  }

  function hostRespond(method: string, params: Record<string, unknown>): { result?: unknown; error?: { code: number; message: string } } {
    const custom = options.onRequest ? options.onRequest(method, params) : undefined;
    if (custom) return custom;
    if (method === 'ui/initialize') {
      return {
        result: {
          protocolVersion: '2026-01-26',
          hostCapabilities: options.hostCapabilities ?? {},
          hostContext: options.hostContext ?? {},
        },
      };
    }
    if (method === 'tools/call') {
      const toolName = params.name;
      if (toolName === 'pxs_read_rig') {
        const args = asRecord(params.arguments);
        const wantsVfx = args.includeVfxBank === true;
        const hasRigSelector = typeof args.path === 'string' || typeof args.rigId === 'string';
        if (wantsVfx && !hasRigSelector) {
          const rawVfx = readFileSync(VFX_BANK_PATH, 'utf8');
          const vfxBank = JSON.parse(rawVfx) as VfxBank;
          return {
            result: {
              content: [{ type: 'text', text: 'ok' }],
              structuredContent: {
                schemaVersion: 'vfx-bank/1',
                assetCount: Object.keys(vfxBank.assets || {}).length,
                bytes: Buffer.byteLength(rawVfx, 'utf8'),
                vfxBank,
              },
            },
          };
        }
        const rig = options.rig || loadRig(SIDE_CHIBI_RIG_PATH);
        const structured: Record<string, unknown> = {
          rig,
          source: options.source || { kind: 'builtin', id: (typeof args.rigId === 'string' ? args.rigId : rig.id) || 'rig' },
        };
        if (wantsVfx) {
          structured.vfxBank = JSON.parse(readFileSync(VFX_BANK_PATH, 'utf8')) as VfxBank;
        }
        return {
          result: {
            content: [{ type: 'text', text: 'ok' }],
            structuredContent: structured,
          },
        };
      }
      if (toolName === 'pxs_list_rigs') {
        return {
          result: {
            content: [{ type: 'text', text: 'ok' }],
            structuredContent: {
              builtinRigs: options.builtinRigs || [{ id: 'side_chibi_64_mvp', label: 'Side Chibi 64', default: true }],
              workspaceRigs: options.workspaceRigs || [],
            },
          },
        };
      }
      return { result: { content: [{ type: 'text', text: 'ok' }], structuredContent: {} } };
    }
    if (method === 'resources/read') {
      const rig = options.rig || loadRig(SIDE_CHIBI_RIG_PATH);
      const blob = options.fileBlob ?? base64OfText(JSON.stringify(rig));
      return { result: { contents: [{ uri: params.uri, mimeType: 'application/octet-stream', blob }] } };
    }
    return { result: {} };
  }

  const windowObj = {
    ...(options.innerWidth !== undefined ? { innerWidth: options.innerWidth } : {}),
    parent: {
      postMessage(message: PostedMessage): void {
        posted.push({ message, at: Date.now() });
        if (!message || typeof message !== 'object' || !('id' in message) || typeof message.method !== 'string') return;
        const params = asRecord(message.params);
        requests.push({ method: message.method, params });
        if (options.holdRequest && options.holdRequest(message.method, params)) return;
        const response = hostRespond(message.method, params);
        if (response.error) deliver({ jsonrpc: '2.0', id: message.id, error: response.error });
        else deliver({ jsonrpc: '2.0', id: message.id, result: response.result });
      },
    },
    addEventListener(type: string, listener: (event: { data: unknown }) => void): void {
      if (type === 'message') messageListeners.push(listener);
      else if (type === 'keydown') keyListeners.push(listener as (event: Record<string, unknown>) => void);
      else if (type === 'resize') resizeListeners.push(listener as () => void);
      else {
        const list = windowListeners.get(type) || [];
        list.push(listener as (event: Record<string, unknown>) => void);
        windowListeners.set(type, list);
      }
    },
    removeEventListener(): void {},
  };

  const rafQueue: Array<{ id: number; cb: (timestamp: number) => void }> = [];
  const timers: Array<{ id: number; cb: () => void; ms: number }> = [];
  const clipboard: string[] = [];
  let rafId = 1;
  let timeoutId = 1;
  const sandbox: Record<string, unknown> = {
    window: windowObj,
    document,
    atob: (value: string) => Buffer.from(String(value), 'base64').toString('binary'),
    btoa: (value: string) => Buffer.from(String(value), 'binary').toString('base64'),
    TextDecoder,
    TextEncoder,
    requestAnimationFrame(cb: (timestamp: number) => void) {
      const id = rafId++;
      rafQueue.push({ id, cb });
      return id;
    },
    cancelAnimationFrame(id: number) {
      const index = rafQueue.findIndex((entry) => entry.id === id);
      if (index !== -1) rafQueue.splice(index, 1);
    },
    setTimeout(cb: () => void, ms = 0) {
      const id = timeoutId++;
      if (typeof cb === 'function') timers.push({ id, cb, ms });
      return id;
    },
    clearTimeout(id: number) {
      const index = timers.findIndex((entry) => entry.id === id);
      if (index !== -1) timers.splice(index, 1);
    },
    ResizeObserver: class {
      observe(): void {}
      disconnect(): void {}
    },
    navigator: {
      ...(options.navigatorLanguage ? { language: options.navigatorLanguage } : {}),
      ...(options.navigatorLanguages ? { languages: options.navigatorLanguages } : {}),
      clipboard: {
        writeText: async (text: string) => {
          clipboard.push(String(text));
        },
      },
    },
    console,
  };
  const context = vm.createContext(sandbox);

  const scripts: string[] = [];
  const scriptRe = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
  let scriptMatch: RegExpExecArray | null;
  while ((scriptMatch = scriptRe.exec(html))) scripts.push(scriptMatch[1]!);
  assert.ok(scripts.length >= 2, 'expected injected player bundle plus view script');
  const scriptStartedAt = Date.now();
  for (const script of scripts) {
    vm.runInContext(script, context);
  }

  async function flush(): Promise<void> {
    for (let i = 0; i < 12; i++) await new Promise<void>((resolvePromise) => setImmediate(resolvePromise));
  }

  function flushRaf(steps = 1): void {
    for (let i = 0; i < steps; i++) {
      const batch = rafQueue.splice(0);
      for (const entry of batch) entry.cb(16 * (i + 1));
    }
  }

  function flushTimers(maxMs?: number): number[] {
    const fired: number[] = [];
    const candidateIds = new Set(
      timers.filter((entry) => maxMs === undefined || entry.ms <= maxMs).map((entry) => entry.id),
    );
    while (candidateIds.size > 0) {
      const idx = timers.findIndex((entry) => candidateIds.has(entry.id));
      if (idx === -1) break;
      const [entry] = timers.splice(idx, 1);
      candidateIds.delete(entry!.id);
      fired.push(entry!.ms);
      entry!.cb();
    }
    return fired;
  }

  return {
    elements,
    posted,
    requests,
    clipboard,
    downloads,
    scriptStartedAt,
    deliver,
    dispatchKey,
    dispatchResize,
    dispatchWindow,
    flush,
    flushRaf,
    flushTimers,
    rafPending: () => rafQueue.length,
    context,
  };
}

async function runPreview(options: HarnessHostOptions & { rig?: RigBundle; deliverToolResult?: boolean } = {}): Promise<Harness> {
  const views = await loadViews();
  const harness = await runView(views.previewCard, {
    rig: loadRig(SIDE_CHIBI_RIG_PATH),
    ...options,
  });
  await harness.flush();
  if (options.deliverToolResult !== false) {
    const source = options.source || { kind: 'builtin', id: (options.rig && options.rig.id) || 'side_chibi_64_mvp' };
    harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { structuredContent: { source } } });
    await harness.flush();
  }
  return harness;
}

async function runStudio(options: HarnessHostOptions = {}): Promise<Harness> {
  const views = await loadViews();
  const harness = await runView(views.studio, {
    rig: loadRig(SIDE_CHIBI_RIG_PATH),
    ...options,
  });
  await harness.flush();
  return harness;
}

async function runFileViewer(options: HarnessHostOptions & { deliverFile?: boolean; file?: Record<string, string> } = {}): Promise<Harness> {
  const views = await loadViews();
  const harness = await runView(views.fileViewer, {
    rig: loadRig(SIDE_CHIBI_RIG_PATH),
    ...options,
  });
  const file = options.file || { name: 'hero.pxsrig', resourceUri: 'antigravity-file://uuid/hero.pxsrig' };
  if (options.deliverFile !== false) {
    harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { structuredContent: { file } } });
  }
  await harness.flush();
  return harness;
}

function requestParams(harness: Harness, method: string): Record<string, unknown>[] {
  return harness.requests.filter((entry) => entry.method === method).map((entry) => entry.params);
}

function assertBoundedMessageIdentifiers(text: string): void {
  for (const [field, max] of [['rigId', 64], ['action', 64], ['direction', 16], ['palette', 64], ['outfit', 64]] as const) {
    const match = text.match(new RegExp(`(?:^|\\s)${field}=([^\\s]+)`));
    if (match) assert.ok(match[1]!.length <= max, `${field} identifier must stay <= ${max} chars, got ${match[1]!.length}`);
  }
}

function findHeldRequest(
  harness: Harness,
  method: string,
  predicate: (params: Record<string, unknown>) => boolean,
): { id: unknown; params: Record<string, unknown> } {
  const entries = harness.posted.filter((entry) => {
    const message = entry.message;
    return Boolean(message)
      && message.method === method
      && message.id !== undefined
      && message.id !== null
      && predicate(asRecord(message.params));
  });
  const entry = entries[entries.length - 1];
  assert.ok(entry && entry.message, `expected pending ${method} request`);
  return { id: entry.message.id, params: asRecord(entry.message.params) };
}

function deliverRpcResult(harness: Harness, id: unknown, result: unknown): void {
  harness.deliver({ jsonrpc: '2.0', id, result });
}

function deliverRpcError(harness: Harness, id: unknown, message: string): void {
  harness.deliver({ jsonrpc: '2.0', id, error: { code: -32603, message } });
}

function fileContentsResult(uri: string, text: string): { contents: Array<{ uri: string; mimeType: string; blob: string }> } {
  return { contents: [{ uri, mimeType: 'application/octet-stream', blob: base64OfText(text) }] };
}

function rigToolResult(rig: RigBundle, sourceId: string): {
  content: Array<{ type: string; text: string }>;
  structuredContent: { rig: RigBundle; source: { kind: string; id: string } };
} {
  return {
    content: [{ type: 'text', text: 'ok' }],
    structuredContent: { rig, source: { kind: 'builtin', id: sourceId } },
  };
}

function findAllInTree(root: StubElement, predicate: (el: StubElement) => boolean): StubElement[] {
  const result: StubElement[] = [];
  const visit = (node: StubElement) => {
    if (predicate(node)) result.push(node);
    for (const child of node.children) visit(child);
  };
  visit(root);
  return result;
}

function findInTreeById(root: StubElement, id: string): StubElement {
  const found = findAllInTree(root, (el) => el.id === id)[0];
  assert.ok(found, `expected element with id ${id} in card tree`);
  return found;
}

function isElementShown(el: StubElement): boolean {
  let cursor: StubElement | null = el;
  while (cursor) {
    if (cursor.hidden) return false;
    cursor = cursor.parentNode;
  }
  return true;
}

function visibleDisabledControls(card: StubElement): StubElement[] {
  return findAllInTree(card, (el) =>
    (el.tagName === 'BUTTON' || el.tagName === 'SELECT' || el.tagName === 'INPUT')
    && isElementShown(el)
    && el.disabled,
  );
}

test('preview-card renders defaultOutfit frames, sends size-changed, and posts Use in Project array payload', async () => {
  const harness = await runPreview({ hostCapabilities: { message: { text: {} } }, hostContext: { displayMode: 'inline' } });
  const { elements } = harness;
  assert.equal(elements.get('status')!.textContent, '');
  const canvas = elements.get('canvas')!;
  assert.ok(canvas.draws.length > 0, 'expected canvas drawImage calls');
  assert.equal(canvas.width, 64 * 3);
  assert.equal(canvas.height, 80 * 3);
  assertOutfitPixels(canvas.lastSource?.imageData || undefined, 'preview-card');

  const sizeMessages = harness.posted.filter((entry) => entry.message?.method === 'ui/notifications/size-changed');
  assert.ok(sizeMessages.length > 0, 'expected ui/notifications/size-changed');
  const sizeParams = asRecord(sizeMessages[0]!.message.params);
  assert.equal(typeof sizeParams.width, 'number');
  assert.equal(typeof sizeParams.height, 'number');
  assert.ok(Number(sizeParams.width) > 0 && Number(sizeParams.height) > 0);
  assert.ok(sizeMessages[0]!.at - harness.scriptStartedAt < 100, 'size-changed must be sent within 100 ms of view script evaluation');

  const init = requestParams(harness, 'ui/initialize')[0]!;
  assert.equal(asRecord(init.appInfo).version, SERVER_VERSION);
  assert.equal(harness.posted.filter((entry) => entry.message?.method === 'ui/notifications/initialized').length, 1);

  const useBtn = elements.get('use-in-project')!;
  assert.equal(useBtn.disabled, false, 'hostCapabilities.message object enables Use in Project');
  useBtn.dispatch('click');
  await harness.flush();
  const uiMessages = requestParams(harness, 'ui/message');
  assert.equal(uiMessages.length, 1);
  const payload = uiMessages[0]!;
  assert.equal(payload.role, 'user');
  assert.ok(Array.isArray(payload.content), 'ui/message content must be an array');
  const content = payload.content as unknown[];
  assert.equal(content.length, 1);
  const block = asRecord(content[0]);
  assert.equal(block.type, 'text');
  assert.equal(typeof block.text, 'string');
  const messageText = String(block.text);
  assert.match(messageText, /Use in Project/);
  assert.match(messageText, /side_chibi_64_mvp/);
  assert.match(messageText, /action=idle/);
  assert.match(messageText, /palette=original/);
  assert.match(messageText, /outfit=adventurer_tunic/);
  assert.doesNotMatch(messageText, /\/api\/rigs\/|\bLUT\b/);
  assert.equal(elements.get('feedback-status')!.textContent, 'Sent to chat.');
});

test('preview-card surfaces real ui/message failure text and keeps Refine open on failure', async () => {
  const harness = await runPreview({
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'inline' },
    onRequest(method) {
      if (method === 'ui/message') return { error: { code: -32603, message: 'host rejected message' } };
      return undefined;
    },
  });
  const useBtn = harness.elements.get('use-in-project')!;
  assert.equal(useBtn.disabled, false);
  useBtn.dispatch('click');
  await harness.flush();
  assert.match(harness.elements.get('feedback-status')!.textContent, /host rejected message/);
  assert.equal(useBtn.disabled, false, 'send failure must not permanently disable Use in Project');

  harness.elements.get('refine-toggle')!.dispatch('click');
  harness.elements.get('refine-input')!.value = 'Rounder boots';
  harness.elements.get('refine-send')!.dispatch('click');
  await harness.flush();
  const statusText = harness.elements.get('feedback-status')!.textContent;
  assert.match(statusText, /host rejected message/);
  assert.doesNotMatch(statusText, /unavailable in this view/);
  assert.equal(harness.elements.get('refine-composer')!.hidden, false, 'failed refine stays open for retry');
  assert.equal(harness.elements.get('refine-send')!.disabled, false);
});

test('preview-card gates chat actions on hostCapabilities.message object and displayMode without noise text', async () => {
  const cases: Array<{ hostCapabilities: unknown; displayMode: string; enabled: boolean }> = [
    { hostCapabilities: { message: { text: {} } }, displayMode: 'inline', enabled: true },
    { hostCapabilities: { message: {} }, displayMode: 'inline', enabled: true },
    { hostCapabilities: {}, displayMode: 'inline', enabled: false },
    { hostCapabilities: { message: false }, displayMode: 'inline', enabled: false },
    { hostCapabilities: { message: { text: {} } }, displayMode: 'global', enabled: false },
  ];
  for (const entry of cases) {
    const harness = await runPreview({
      hostCapabilities: entry.hostCapabilities,
      hostContext: { displayMode: entry.displayMode },
    });
    assert.equal(harness.elements.get('use-in-project')!.disabled, !entry.enabled, JSON.stringify(entry));
    assert.equal(harness.elements.get('refine-toggle')!.disabled, !entry.enabled, JSON.stringify(entry));
    assert.equal(harness.elements.get('feedback-status')!.textContent, '');
    if (!entry.enabled) {
      harness.elements.get('use-in-project')!.dispatch('click');
      harness.elements.get('refine-toggle')!.dispatch('click');
      await harness.flush();
      assert.equal(requestParams(harness, 'ui/message').length, 0, 'gated buttons must not send ui/message');
      assert.equal(harness.elements.get('refine-composer')!.hidden, true);
    }
  }
});

test('studio renders defaultOutfit pixels and gates co-pilot actions between aux_pane and global', async () => {
  const aux = await runStudio({ hostCapabilities: { message: { text: {} } }, hostContext: { displayMode: 'aux_pane' } });
  assert.equal(aux.elements.get('app')!.getAttribute('data-mode'), 'aux_pane');
  assert.equal(aux.elements.get('library'), undefined, 'aux_pane has no stacked library list');
  assert.equal(aux.elements.get('aux-switcher')!.hidden, false, 'aux_pane uses compact top-bar switcher');
  assert.equal(aux.elements.get('status')!.textContent, '', 'first screen has no filler status text');
  const canvas = aux.elements.get('canvas')!;
  assert.ok(canvas.draws.length > 0);
  assertOutfitPixels(canvas.lastSource?.imageData || undefined, 'studio');
  assert.equal(aux.elements.get('copilot-footer')!.hidden, false);
  const useBtn = aux.elements.get('use-in-project')!;
  assert.equal(useBtn.hidden, false);
  assert.equal(useBtn.disabled, false);
  assert.equal(useBtn.textContent, 'Use in Project');
  assert.equal(aux.elements.get('refine-toggle')!.textContent, 'Refine…');
  assert.equal(aux.elements.get('refine-toggle')!.disabled, false);
  useBtn.dispatch('click');
  await aux.flush();
  const messages = requestParams(aux, 'ui/message');
  assert.equal(messages.length, 1);
  assert.equal(messages[0]!.role, 'user');
  const auxContent = messages[0]!.content;
  assert.ok(Array.isArray(auxContent));
  const auxBlock = asRecord(auxContent[0]);
  assert.equal(auxBlock.type, 'text');
  assert.match(String(auxBlock.text), /outfit=adventurer_tunic/);
  assert.match(String(auxBlock.text), /path=builtin:side_chibi_64_mvp/);
  assert.doesNotMatch(String(auxBlock.text), /\/api\/rigs\//);
  assert.equal(aux.elements.get('feedback-status')!.textContent, 'Sent to chat.');

  const global = await runStudio({ hostCapabilities: { message: { text: {} } }, hostContext: { displayMode: 'global' } });
  assert.equal(global.elements.get('app')!.getAttribute('data-mode'), 'global');
  assert.equal(global.elements.get('copilot-footer')!.hidden, true, 'global shows no chat bar');
  assert.equal(global.elements.get('hub')!.hidden, false, 'global shows Global Hub');
  assert.equal(global.elements.get('body-wrap')!.hidden, true, 'global hides project stage & library');
  assert.equal(global.elements.get('library'), undefined);
  global.elements.get('use-in-project')!.dispatch('click');
  await global.flush();
  assert.equal(requestParams(global, 'ui/message').length, 0, 'global never sends chat messages');

  const missing = await runStudio({ hostCapabilities: {}, hostContext: { displayMode: 'aux_pane' } });
  assert.equal(missing.elements.get('use-in-project')!.disabled, true);
  assert.equal(missing.elements.get('refine-toggle')!.disabled, true);
  assert.equal(missing.elements.get('feedback-status')!.textContent, '');
  missing.elements.get('use-in-project')!.dispatch('click');
  await missing.flush();
  assert.equal(requestParams(missing, 'ui/message').length, 0);
  const falseCap = await runStudio({ hostCapabilities: { message: false }, hostContext: { displayMode: 'aux_pane' } });
  assert.equal(falseCap.elements.get('use-in-project')!.disabled, true);

  const init = requestParams(aux, 'ui/initialize')[0]!;
  assert.equal(asRecord(init.appInfo).version, SERVER_VERSION);
  assert.ok(requestParams(aux, 'tools/call').some((params) => params.name === 'pxs_list_rigs'));
  assert.ok(requestParams(aux, 'tools/call').some((params) => params.name === 'pxs_read_rig'));
});

test('file-viewer reads base64 via resources/read and saves defaultOutfit only when writable and dirty', async () => {
  const file = { name: 'hero.pxsrig', resourceUri: 'antigravity-file://uuid/hero.pxsrig' };
  const harness = await runFileViewer({
    hostContext: { displayMode: 'inline', 'com.google.antigravity/resources': { write: true } },
    file,
  });
  const { elements } = harness;
  assert.equal(elements.get('status')!.textContent, '', 'clean first paint has no filler status text');
  assert.equal(elements.get('file-name')!.textContent, 'hero.pxsrig');
  const canvas = elements.get('canvas')!;
  assert.ok(canvas.draws.length > 0);
  assertOutfitPixels(canvas.lastSource?.imageData || undefined, 'file-viewer');
  assert.equal(elements.get('outfit')!.value, 'adventurer_tunic');
  const reads = requestParams(harness, 'resources/read');
  assert.equal(reads.length, 1);
  assert.equal(reads[0]!.uri, file.resourceUri);
  const save = elements.get('save-outfit')!;
  assert.equal(save.hidden, true, 'save button hidden while outfit equals defaultOutfit');
  assert.equal(save.disabled, true, 'save button inactive while outfit equals defaultOutfit');
  assert.equal(elements.get('dirty-label')!.textContent, 'Matches saved default outfit');
  assert.equal(elements.get('dirty-dot')!.hidden, true);
  const init = requestParams(harness, 'ui/initialize')[0]!;
  assert.equal(asRecord(init.appInfo).version, SERVER_VERSION);

  // Previewing Base body never enables save: dot hidden, save hidden+disabled, quiet secondary note, zero writes.
  const outfitSelect = elements.get('outfit')!;
  outfitSelect.value = 'base';
  outfitSelect.dispatch('change');
  await harness.flush();
  assert.equal(save.hidden, true, 'base body save button stays hidden');
  assert.equal(save.disabled, true, 'base body save button is disabled');
  assert.equal(elements.get('save-status')!.textContent, '', 'base body shows no outfit rejection prompt');
  assert.equal(elements.get('dirty-dot')!.hidden, true);
  assert.equal(elements.get('dirty-label')!.textContent, 'Base body cannot be saved as default');
  save.dispatch('click');
  await harness.flush();
  assert.equal(requestParams(harness, 'com.google.antigravity/resources/write').length, 0, 'base body click never writes');
  assert.equal(save.hidden, true);
  assert.equal(save.disabled, true);
  outfitSelect.value = 'adventurer_tunic';
  outfitSelect.dispatch('change');
  await harness.flush();
  assert.equal(save.hidden, true, 'returning to defaultOutfit returns to clean');
  assert.equal(save.disabled, true);
  assert.equal(elements.get('save-status')!.textContent, '', 'returning to clean keeps save status clear');
  assert.equal(elements.get('dirty-label')!.textContent, 'Matches saved default outfit');
  save.dispatch('click');
  await harness.flush();
  assert.equal(requestParams(harness, 'com.google.antigravity/resources/write').length, 0, 'clean save click never writes');

  // Write-back updates defaultOutfit only on explicit dirty selection.
  const rigNoDefault = loadRig(SIDE_CHIBI_RIG_PATH);
  delete rigNoDefault.defaultOutfit;
  const writeHarness = await runFileViewer({
    rig: rigNoDefault,
    hostContext: { 'com.google.antigravity/resources': { write: true } },
    file,
  });
  const whOutfit = writeHarness.elements.get('outfit')!;
  assert.equal(whOutfit.value, 'base');
  assert.equal(writeHarness.elements.get('save-outfit')!.disabled, true);
  whOutfit.value = 'adventurer_tunic';
  whOutfit.dispatch('change');
  await writeHarness.flush();
  assertOutfitPixels(writeHarness.elements.get('canvas')!.lastSource?.imageData || undefined, 'file-viewer outfit select');
  assert.equal(writeHarness.elements.get('save-outfit')!.disabled, false);
  writeHarness.elements.get('save-outfit')!.dispatch('click');
  await writeHarness.flush();
  const updatedWrites = requestParams(writeHarness, 'com.google.antigravity/resources/write');
  assert.equal(updatedWrites.length, 1);
  assert.deepEqual(Object.keys(updatedWrites[0]!).sort(), ['text', 'uri'], 'write payload carries exactly { uri, text }');
  assert.equal(updatedWrites[0]!.uri, file.resourceUri);
  const updatedText = updatedWrites[0]!.text;
  assert.ok(typeof updatedText === 'string');
  const updatedRig = JSON.parse(updatedText) as RigBundle;
  assert.equal(updatedRig.schemaVersion, 'pxs-rig-character/1');
  assert.equal(updatedRig.defaultOutfit, 'adventurer_tunic');
  assert.equal(writeHarness.elements.get('outfit')!.value, 'adventurer_tunic', 'saved default outfit becomes the resolved outfit');
  assert.equal(writeHarness.elements.get('save-outfit')!.hidden, true, 'view returns to clean after saving');
  assert.equal(writeHarness.elements.get('save-outfit')!.disabled, true);
  assert.equal(writeHarness.elements.get('save-status')!.textContent, 'Saved as default outfit');
  assert.match(writeHarness.elements.get('code-snippet')!.textContent, /outfit="adventurer_tunic"/);
  assert.match(writeHarness.elements.get('code-snippet')!.textContent, /src="\.\/hero\.pxsrig"/);

  // Capability gating: dirty outfit without write capability never exposes an active save control.
  for (const hostContext of [{ displayMode: 'inline' }, { 'com.google.antigravity/resources': { write: false } }]) {
    const readOnlyRig = loadRig(SIDE_CHIBI_RIG_PATH);
    delete readOnlyRig.defaultOutfit;
    const gated = await runFileViewer({ rig: readOnlyRig, hostContext, file });
    const gOutfit = gated.elements.get('outfit')!;
    gOutfit.value = 'adventurer_tunic';
    gOutfit.dispatch('change');
    await gated.flush();
    assert.equal(gated.elements.get('dirty-dot')!.hidden, false, 'dirty indicator still shown when read-only');
    assert.equal(gated.elements.get('save-outfit')!.hidden, true);
    assert.equal(gated.elements.get('save-outfit')!.disabled, true);
    assert.equal(gated.elements.get('save-status')!.textContent, 'Host is read-only — cannot save', 'read-only dirty explains why saving is unavailable');
    gated.elements.get('save-outfit')!.dispatch('click');
    await gated.flush();
    assert.equal(requestParams(gated, 'com.google.antigravity/resources/write').length, 0);

    gOutfit.value = 'base';
    gOutfit.dispatch('change');
    await gated.flush();
    assert.equal(gated.elements.get('dirty-dot')!.hidden, true, 'base body never lights dirty dot even when read-only');
    assert.equal(gated.elements.get('save-outfit')!.hidden, true);
    assert.equal(gated.elements.get('save-outfit')!.disabled, true);
    assert.equal(gated.elements.get('dirty-label')!.textContent, 'Base body cannot be saved as default');
    assert.equal(gated.elements.get('save-status')!.textContent, '');
  }

  // Write failures surface the real host error text and allow retry while still dirty.
  const rigForFail = loadRig(SIDE_CHIBI_RIG_PATH);
  delete rigForFail.defaultOutfit;
  const failedWrite = await runFileViewer({
    rig: rigForFail,
    hostContext: { 'com.google.antigravity/resources': { write: true } },
    file,
    onRequest(method) {
      if (method === 'com.google.antigravity/resources/write') {
        return { error: { code: -32603, message: 'disk is read-only' } };
      }
      return undefined;
    },
  });
  failedWrite.elements.get('outfit')!.value = 'adventurer_tunic';
  failedWrite.elements.get('outfit')!.dispatch('change');
  await failedWrite.flush();
  failedWrite.elements.get('save-outfit')!.dispatch('click');
  await failedWrite.flush();
  assert.match(failedWrite.elements.get('save-status')!.textContent, /disk is read-only/);
  assert.equal(failedWrite.elements.get('save-outfit')!.hidden, false);
  assert.equal(failedWrite.elements.get('save-outfit')!.disabled, false, 'failed save stays retryable while dirty');

  // Base64/JSON and schema validation keep real error text and hide the stage on load errors.
  let badReads = 0;
  const bad = await runFileViewer({
    hostContext: {},
    file,
    onRequest(method, params) {
      if (method === 'resources/read') {
        badReads++;
        if (badReads === 1) {
          return { result: { contents: [{ uri: params.uri, mimeType: 'application/octet-stream', blob: base64OfText('{not-json') }] } };
        }
      }
      return undefined;
    },
  });
  assert.equal(bad.elements.get('error')!.hidden, false);
  assert.match(bad.elements.get('error')!.textContent, /Invalid JSON/);
  assert.equal(bad.elements.get('stage')!.hidden, true, 'error state must hide the stage');
  assert.equal(bad.elements.get('save-bar')!.hidden, true);
  bad.deliver({
    jsonrpc: '2.0',
    method: 'ui/notifications/tool-result',
    params: { structuredContent: { file: { name: 'fixed.pxsrig', resourceUri: 'antigravity-file://uuid/fixed.pxsrig' } } },
  });
  await bad.flush();
  assert.equal(bad.elements.get('stage')!.hidden, false, 'successful load restores the stage');
  assert.equal(bad.elements.get('error')!.hidden, true);

  const wrongSchema = await runView((await loadViews()).fileViewer, {
    fileBlob: base64OfText(JSON.stringify({ schemaVersion: 'pxs-rig-character/0', actions: {} })),
    hostContext: {},
  });
  wrongSchema.deliver({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { structuredContent: { file } } });
  await wrongSchema.flush();
  assert.equal(wrongSchema.elements.get('stage')!.hidden, true);
  assert.match(wrongSchema.elements.get('error')!.textContent, /schemaVersion must be pxs-rig-character\/1/);
});

test('file-viewer Save aborts when the file changed on disk and recovers via Reload File', async () => {
  const file = { name: 'hero.pxsrig', resourceUri: 'antigravity-file://uuid/hero.pxsrig' };
  let reads = 0;
  const externalRig = { ...loadRig(SIDE_CHIBI_RIG_PATH), id: 'external_edit', defaultOutfit: 'adventurer_tunic' };
  const initialRig = loadRig(SIDE_CHIBI_RIG_PATH);
  delete initialRig.defaultOutfit;
  const changedBlob = base64OfText(JSON.stringify(externalRig));
  const harness = await runFileViewer({
    hostContext: { 'com.google.antigravity/resources': { write: true } },
    rig: initialRig,
    file,
    onRequest(method, params) {
      if (method === 'resources/read') {
        reads++;
        if (reads > 1) {
          return { result: { contents: [{ uri: params.uri, mimeType: 'application/octet-stream', blob: changedBlob }] } };
        }
      }
      return undefined;
    },
  });
  harness.elements.get('outfit')!.value = 'adventurer_tunic';
  harness.elements.get('outfit')!.dispatch('change');
  await harness.flush();
  const save = harness.elements.get('save-outfit')!;
  assert.equal(save.disabled, false);
  save.dispatch('click');
  await harness.flush();
  assert.equal(requestParams(harness, 'com.google.antigravity/resources/write').length, 0, 'must not write when the file changed');
  assert.equal(harness.elements.get('conflict-banner')!.hidden, false, 'conflict banner shown on disk mismatch');
  assert.equal(harness.elements.get('save-bar')!.hidden, true, 'conflict banner replaces save bar');
  assert.match(harness.elements.get('conflict-detail')!.textContent, /changed on disk/i);
  assert.equal(harness.elements.get('save-status')!.textContent, '', 'conflict state clears stale Saving… status text');
  assert.equal(save.disabled, true);

  harness.elements.get('reload-file')!.dispatch('click');
  await harness.flush();
  assert.equal(harness.elements.get('conflict-banner')!.hidden, true, 'Reload File clears conflict banner');
  assert.equal(harness.elements.get('save-bar')!.hidden, false, 'save bar returns after reload');
  assert.equal(harness.elements.get('error')!.hidden, true);
  assert.equal(harness.elements.get('stage')!.hidden, false);
  assert.equal(harness.elements.get('toast')!.hidden, false, 'Reload File shows confirmation toast');
  assert.equal(harness.elements.get('toast')!.textContent, 'Reloaded latest file from disk');
  assert.equal(harness.elements.get('dirty-label')!.textContent, 'Matches saved default outfit');
  assert.equal(save.hidden, true, 'reloaded file starts clean');
  assert.equal(specValue(harness, 'id'), 'external_edit', 'reload pulled the latest disk content');
});

test('file-viewer reloads fresh content when the same URI is reopened through a tool-input/tool-result pair and Save then succeeds', async () => {
  const file = { name: 'hero.pxsrig', resourceUri: 'antigravity-file://uuid/hero.pxsrig' };
  const baseRig = loadRig(SIDE_CHIBI_RIG_PATH);
  delete baseRig.defaultOutfit;
  const updatedRig = { ...baseRig, id: 'hero_v2' };
  let blob = base64OfText(JSON.stringify(baseRig));
  const harness = await runFileViewer({
    hostContext: { 'com.google.antigravity/resources': { write: true } },
    file,
    deliverFile: false,
    onRequest(method, params) {
      if (method === 'resources/read') {
        return { result: { contents: [{ uri: params.uri, mimeType: 'application/octet-stream', blob }] } };
      }
      return undefined;
    },
  });
  const deliverPair = () => {
    harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/tool-input', params: { arguments: { file } } });
    harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { structuredContent: { file } } });
  };
  deliverPair();
  await harness.flush();
  assert.equal(harness.elements.get('status')!.textContent, '');
  assert.equal(specValue(harness, 'id'), 'side_chibi_64_mvp');
  assert.equal(requestParams(harness, 'resources/read').length, 1);

  harness.elements.get('outfit')!.value = 'adventurer_tunic';
  harness.elements.get('outfit')!.dispatch('change');
  await harness.flush();
  blob = base64OfText(JSON.stringify(updatedRig));
  harness.elements.get('save-outfit')!.dispatch('click');
  await harness.flush();
  assert.equal(requestParams(harness, 'com.google.antigravity/resources/write').length, 0, 'stale save must abort');
  assert.equal(harness.elements.get('conflict-banner')!.hidden, false);
  assert.match(harness.elements.get('conflict-detail')!.textContent, /changed on disk/);
  assert.equal(requestParams(harness, 'resources/read').length, 2, 'save mismatch re-reads the file before aborting');

  deliverPair();
  await harness.flush();
  assert.equal(requestParams(harness, 'resources/read').length, 3, 'fresh pair must reload the same URI');
  assert.equal(harness.elements.get('conflict-banner')!.hidden, true);
  assert.equal(specValue(harness, 'id'), 'hero_v2', 'same-URI reopen must reload fresh content');

  harness.elements.get('outfit')!.value = 'adventurer_tunic';
  harness.elements.get('outfit')!.dispatch('change');
  await harness.flush();
  harness.elements.get('save-outfit')!.dispatch('click');
  await harness.flush();
  const writes = requestParams(harness, 'com.google.antigravity/resources/write');
  assert.equal(writes.length, 1, 'save must succeed after the same-URI reopen');
  assert.equal(harness.elements.get('save-status')!.textContent, 'Saved as default outfit');
  assert.equal(harness.elements.get('save-outfit')!.hidden, true);
  const written = JSON.parse(String(writes[0]!.text)) as RigBundle;
  assert.equal(written.id, 'hero_v2');
  assert.equal(written.defaultOutfit, 'adventurer_tunic');
});

test('file-viewer ignores duplicate same-URI tool-result notifications after a settled load', async () => {
  const file = { name: 'hero.pxsrig', resourceUri: 'antigravity-file://uuid/hero.pxsrig' };
  const harness = await runFileViewer({ hostContext: { displayMode: 'inline' }, file, deliverFile: false });
  const deliverPair = () => {
    harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/tool-input', params: { arguments: { file } } });
    harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { structuredContent: { file } } });
  };
  deliverPair();
  await harness.flush();
  assert.equal(harness.elements.get('status')!.textContent, '');
  assert.equal(requestParams(harness, 'resources/read').length, 1);

  const { elements } = harness;
  findInTreeById(elements.get('viewer')!, 'palette-btn-ember').dispatch('click');
  await harness.flush();
  elements.get('zoom-in')!.dispatch('click');
  elements.get('zoom-in')!.dispatch('click');
  await harness.flush();
  elements.get('timeline')!.children[1]!.dispatch('click');
  await harness.flush();
  assert.equal(elements.get('play')!.textContent, 'Play');
  assert.equal(elements.get('frame-label')!.textContent, 'Frame 2 / 4');
  assert.equal(elements.get('timeline')!.children[1]!.getAttribute('aria-current'), 'step');
  const drawsBefore = elements.get('canvas')!.draws.length;

  const deliverResult = () => {
    harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { structuredContent: { file } } });
  };
  deliverResult();
  deliverResult();
  await harness.flush();

  assert.equal(requestParams(harness, 'resources/read').length, 1, 'duplicate tool-result must not issue another resources/read');
  assert.equal(elements.get('stage')!.hidden, false);
  assert.equal(elements.get('error')!.hidden, true);
  assert.equal(findInTreeById(elements.get('viewer')!, 'palette-btn-ember').getAttribute('aria-pressed'), 'true', 'palette selection must be retained');
  assert.match(elements.get('code-snippet')!.textContent, /palette="ember"/);
  assert.match(elements.get('code-snippet')!.textContent, /scale="[34]"/);
  assert.equal(elements.get('play')!.textContent, 'Play', 'playback must not restart');
  assert.equal(elements.get('frame-label')!.textContent, 'Frame 2 / 4', 'frame position must be retained');
  assert.equal(elements.get('canvas')!.draws.length, drawsBefore, 'settled view must not re-render');
});

test('file-viewer ignores duplicate same-URI notifications while a load is in flight', async () => {
  const file = { name: 'hero.pxsrig', resourceUri: 'antigravity-file://uuid/hero.pxsrig' };
  const rig = loadRig(SIDE_CHIBI_RIG_PATH);
  let holdReads = true;
  const harness = await runFileViewer({
    hostContext: { displayMode: 'inline' },
    file,
    deliverFile: false,
    holdRequest: (method) => holdReads && method === 'resources/read',
    onRequest(method, params) {
      if (method === 'resources/read') {
        return { result: fileContentsResult(String(params.uri), JSON.stringify(rig)) };
      }
      return undefined;
    },
  });
  harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/tool-input', params: { arguments: { file } } });
  await harness.flush();
  const read = findHeldRequest(harness, 'resources/read', (params) => params.uri === file.resourceUri);
  harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/tool-input', params: { arguments: { file } } });
  harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { structuredContent: { file } } });
  await harness.flush();
  assert.equal(requestParams(harness, 'resources/read').length, 1, 'in-flight duplicates must not issue another resources/read');

  holdReads = false;
  deliverRpcResult(harness, read.id, fileContentsResult(file.resourceUri, JSON.stringify(rig)));
  await harness.flush();
  assert.equal(harness.elements.get('status')!.textContent, '');
  assert.equal(harness.elements.get('stage')!.hidden, false);
  assert.equal(specValue(harness, 'id'), 'side_chibi_64_mvp');
});

test('preview-card pure preview-first inline removes legacy controls, keeps <=6 control groups, and supports action switch + dir cycle', async () => {
  const views = await loadViews();
  assert.ok(!views.previewCard.includes('"vfx-bank/1"'), 'preview-card must strictly exclude vfx-bank.json');
  assert.ok(Buffer.byteLength(views.previewCard, 'utf8') < 140 * 1024, 'preview-card must stay < 140 KB');
  assert.match(views.previewCard, /\.inline-stage\{height:264px/);
  assert.match(views.previewCard, /\.inline-stage\{[^}]*padding:0 12px 40px/);
  assert.match(views.previewCard, /#stage-rig-wrap\{[^}]*flex:0 0 auto/);
  assert.match(views.previewCard, /#card\{[^}]*height:346px/);
  assert.match(views.previewCard, /\.stage-transport\{[^}]*opacity:0;[^}]*pointer-events:none/);
  assert.match(views.previewCard, /\.inline-stage:hover \.stage-transport,[^}]*\.inline-stage:focus-within \.stage-transport[^{]*\{opacity:1;pointer-events:auto/);
  assert.match(views.previewCard, /\.stage-transport\{[^}]*transition:opacity\b/);
  assert.doesNotMatch(views.previewCard, /transition:\s*all\b/);
  assert.match(views.previewCard, /\.refine-composer\{[^}]*bottom:calc\(100% \+ 6px\);[^}]*padding:6px 8px/);
  assert.match(views.previewCard, /\.refine-chip\{height:20px/);
  assert.match(views.previewCard, /#refine-input\{[^}]*height:26px/);
  assert.match(views.previewCard, /#refine-send\{height:26px/);
  assert.match(views.previewCard, /#refine-close\{width:24px;height:24px;padding:0/);
  assert.doesNotMatch(views.previewCard, /\.stage-transport\{[^}]*(?:display:\s*none|visibility:\s*hidden)/);

  const harness = await runPreview({ hostCapabilities: { message: { text: {} } }, hostContext: { displayMode: 'inline' } });
  const { elements } = harness;
  for (const removedId of ['palette-group', 'outfit', 'outfit-group', 'weapon-toggle', 'headgear-toggle', 'vfx-toggle', 'zoom-in', 'zoom-out', 'zoom-auto', 'prev-frame', 'step', 'details-toggle', 'details-popover']) {
    assert.equal(elements.get(removedId), undefined, `removed inline control #${removedId} must not exist`);
  }
  assert.equal(elements.get('dir-cycle')!.hidden, true, 'single-direction rig hides dir cycle pill');
  assert.equal(elements.get('frame-label')!.textContent, 'Frame 1 / 4');
  elements.get('play')!.dispatch('click');
  assert.equal(elements.get('play')!.textContent, 'Play');
  elements.get('play')!.dispatch('click');
  assert.equal(elements.get('play')!.textContent, 'Pause');

  elements.get('action-toggle')!.dispatch('click');
  assert.equal(elements.get('action-menu')!.hidden, false);
  const runItem = findAllInTree(elements.get('action-menu')!, (el) => el.dataset.action === 'run')[0];
  assert.ok(runItem, 'grouped menu lists run action');
  runItem!.dispatch('click');
  await harness.flush();
  assert.equal(elements.get('action-menu')!.hidden, true);
  assert.equal(elements.get('action-toggle')!.textContent, 'Run');

  elements.get('use-in-project')!.dispatch('click');
  await harness.flush();
  const messages = requestParams(harness, 'ui/message');
  assert.equal(messages.length, 1);
  assert.ok(Array.isArray(messages[0]!.content));
  const text = String(asRecord((messages[0]!.content as unknown[])[0]).text);
  assert.match(text, /rigId=side_chibi_64_mvp/);
  assert.match(text, /path=builtin:side_chibi_64_mvp/);
  assert.match(text, /action=run/);
  assert.match(text, /palette=original/);
  assert.match(text, /outfit=adventurer_tunic/);
  assert.match(text, /scale=3/);
  assert.doesNotMatch(text, /\bLUT\b|\/api\/rigs\//);
  assert.equal(elements.get('feedback-status')!.textContent, 'Sent to chat.');
});

test('studio timeline click jumps and pauses, supports step/flip/zoom 1x-6x, and Refresh calls pxs_list_rigs', async () => {
  const harness = await runStudio({ hostCapabilities: { message: { text: {} } }, hostContext: { displayMode: 'aux_pane' } });
  const { elements } = harness;
  const canvas = elements.get('canvas')!;
  const timeline = elements.get('timeline')!;
  assert.equal(timeline.children.length, 4, 'timeline renders one button per frame');
  assert.equal(elements.get('frame-label')!.textContent, 'Frame 1 / 4');

  timeline.children[2]!.dispatch('click');
  await harness.flush();
  assert.equal(elements.get('play')!.textContent, 'Play', 'timeline click pauses playback');
  assert.equal(elements.get('frame-label')!.textContent, 'Frame 3 / 4', 'timeline click jumps to the selected frame');
  assert.equal(timeline.children[2]!.getAttribute('aria-current'), 'step', 'active frame pip exposes aria-current');
  harness.flushRaf(8);
  assert.equal(elements.get('frame-label')!.textContent, 'Frame 3 / 4', 'playback stays paused after timeline click');

  elements.get('step')!.dispatch('click');
  await harness.flush();
  assert.equal(elements.get('frame-label')!.textContent, 'Frame 4 / 4');
  assert.equal(elements.get('play')!.textContent, 'Play');

  elements.get('prev-frame')!.dispatch('click');
  assert.equal(elements.get('frame-label')!.textContent, 'Frame 3 / 4');

  elements.get('play')!.dispatch('click');
  assert.equal(elements.get('play')!.textContent, 'Pause');

  canvas.ops.length = 0;
  elements.get('flip')!.dispatch('click');
  await harness.flush();
  assert.ok(canvas.ops.includes('scale:-1,1'), 'Flip mirrors the canvas horizontally');
  canvas.ops.length = 0;
  elements.get('flip')!.dispatch('click');
  await harness.flush();
  assert.ok(!canvas.ops.includes('scale:-1,1'), 'second Flip restores normal orientation');

  // Zoom strictly clamped to 1x..6x via stage zoom controls (Wave 16 MAX_ZOOM = 6).
  for (let i = 0; i < 12; i++) elements.get('zoom-out')!.dispatch('click');
  assert.equal(canvas.width, 64);
  assert.equal(canvas.height, 80);
  assert.equal(elements.get('zoom-out')!.disabled, true);
  for (let i = 0; i < 12; i++) elements.get('zoom-in')!.dispatch('click');
  assert.equal(canvas.width, 64 * 6);
  assert.equal(canvas.height, 80 * 6);
  assert.equal(elements.get('zoom-in')!.disabled, true);

  const listCallsBefore = requestParams(harness, 'tools/call').filter((params) => params.name === 'pxs_list_rigs').length;
  elements.get('refresh')!.dispatch('click');
  await harness.flush();
  const listCallsAfter = requestParams(harness, 'tools/call').filter((params) => params.name === 'pxs_list_rigs').length;
  assert.equal(listCallsAfter, listCallsBefore + 1, 'Refresh calls app-only pxs_list_rigs');
});

test('studio Weapon, Headgear, and VFX pill toggles render gear and taxonomy.vfxRefs overlays', async () => {
  const harness = await runStudio({ hostCapabilities: { message: { text: {} } }, hostContext: { displayMode: 'aux_pane' } });
  const { elements } = harness;
  const canvas = elements.get('canvas')!;
  assertOutfitPixels(canvas.lastSource?.imageData || undefined, 'studio before weapon');
  const baseSignature = imageSignature(canvas.lastSource?.imageData || undefined);
  const weaponSel = elements.get('weapon-select')!;
  assert.equal(elements.get('weapon-group')!.hidden, false);
  assert.equal(weaponSel.value, '');
  weaponSel.value = 'spirit_grimoire';
  weaponSel.dispatch('change');
  await harness.flush();
  const weaponSignature = imageSignature(canvas.lastSource?.imageData || undefined);
  assert.notEqual(weaponSignature, baseSignature, 'Weapon selector must render the rig weapon overlay');
  weaponSel.value = '';
  weaponSel.dispatch('change');
  await harness.flush();
  assert.equal(imageSignature(canvas.lastSource?.imageData || undefined), baseSignature);

  elements.get('action-toggle')!.dispatch('click');
  const castItem = findAllInTree(elements.get('action-menu')!, (el) => el.getAttribute('data-action') === 'cast')[0]!;
  assert.ok(castItem, 'grouped menu offers cast action');
  castItem.dispatch('click');
  await harness.flush();
  const castSignature = imageSignature(canvas.lastSource?.imageData || undefined);
  const vfx = elements.get('vfx-toggle')!;
  assert.equal(vfx.hidden, false);
  vfx.dispatch('click');
  await harness.flush();
  assert.notEqual(imageSignature(canvas.lastSource?.imageData || undefined), castSignature, 'VFX toggle must render taxonomy.vfxRefs overlays');

  const cozy = await runStudio({
    rig: loadRig(COZY_PILOT_RIG_PATH),
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane' },
  });
  const cozyCanvas = cozy.elements.get('canvas')!;
  const cozyBase = imageSignature(cozyCanvas.lastSource?.imageData || undefined);
  const headgearSel = cozy.elements.get('headgear-select')!;
  assert.equal(cozy.elements.get('headgear-group')!.hidden, false, 'cozy pilot defines headgear');
  headgearSel.value = headgearSel.children.find((o) => o.value !== '')!.value;
  headgearSel.dispatch('change');
  await cozy.flush();
  assert.notEqual(imageSignature(cozyCanvas.lastSource?.imageData || undefined), cozyBase, 'Headgear selector must render the rig hat overlay');
});

test('file-viewer keeps technical specs in Details and renders timeline, zoom, step, and copyable relative snippet', async () => {
  const file = { name: 'hero.pxsrig', resourceUri: 'antigravity-file://uuid/hero.pxsrig' };
  const harness = await runFileViewer({ hostContext: { displayMode: 'inline' }, file });
  const { elements } = harness;
  assert.equal(elements.get('status')!.textContent, '');
  assert.equal(elements.get('metadata'), undefined);
  assert.equal(elements.get('lut'), undefined);
  elements.get('details-toggle')!.dispatch('click');
  assert.equal(elements.get('details-popover')!.hidden, false, 'Details opens on one click');
  const specsText = findAllInTree(elements.get('details-specs')!, (el) => el.textContent.length > 0)
    .map((el) => el.textContent).join('\n');
  assert.match(specsText, /side_chibi_64_mvp/);
  assert.match(specsText, /pxs-rig-character\/1/);
  assert.match(specsText, /64×80/);
  assert.match(specsText, /\.\/hero\.pxsrig/);
  const shortcutsText = findAllInTree(elements.get('details-shortcuts')!, (el) => el.textContent.length > 0)
    .map((el) => el.textContent).join('\n');
  assert.match(shortcutsText, /Space/);
  harness.dispatchKey('Escape');
  assert.equal(elements.get('details-popover')!.hidden, true);

  const canvas = elements.get('canvas')!;
  const timeline = elements.get('timeline')!;
  assert.equal(timeline.children.length, 4);
  timeline.children[1]!.dispatch('click');
  await harness.flush();
  assert.equal(elements.get('play')!.textContent, 'Play');
  assert.equal(elements.get('frame-label')!.textContent, 'Frame 2 / 4');
  elements.get('step')!.dispatch('click');
  await harness.flush();
  assert.equal(elements.get('frame-label')!.textContent, 'Frame 3 / 4');
  elements.get('play')!.dispatch('click');
  assert.equal(elements.get('play')!.textContent, 'Pause');

  for (let i = 0; i < 8; i++) elements.get('zoom-in')!.dispatch('click');
  await harness.flush();
  assert.equal(canvas.width, 64 * 6);
  assert.equal(canvas.height, 80 * 6);

  assert.equal(elements.get('code-drawer')!.hidden, true, 'Get Code drawer starts collapsed');
  elements.get('code-toggle')!.dispatch('click');
  assert.equal(elements.get('code-drawer')!.hidden, false);
  assert.equal(elements.get('code-path')!.textContent, './hero.pxsrig');
  const snippetHtml = elements.get('code-snippet')!.textContent;
  assert.match(
    snippetHtml,
    /<pxs-rig id="pxs-rig-side_chibi_64_mvp" src="\.\/hero\.pxsrig" action="idle" direction="S" palette="original" outfit="adventurer_tunic" scale="6"><\/pxs-rig>/,
  );
  assert.doesNotMatch(snippetHtml, /\/api\/rigs\//);
  elements.get('code-copy')!.dispatch('click');
  await harness.flush();
  assert.equal(harness.clipboard.length, 1);
  assert.equal(harness.clipboard[0], snippetHtml);
  assert.equal(elements.get('code-copy')!.textContent, 'Copied');

  findInTreeById(elements.get('viewer')!, 'palette-btn-forest').dispatch('click');
  await harness.flush();
  assert.match(elements.get('code-snippet')!.textContent, /palette="forest"/);
});

test('studio reuses one RigPlayer when selecting a second library rig', async () => {
  const sideRig = loadRig(SIDE_CHIBI_RIG_PATH);
  const cozyRig = loadRig(COZY_PILOT_RIG_PATH);
  const cozyPlan = buildFramePlan(cozyRig);
  const harness = await runStudio({
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane' },
    builtinRigs: [
      { id: 'side_chibi_64_mvp', label: 'Side Chibi 64', default: true },
      { id: 'cozy_48_pilot', label: 'Cozy 48 Pilot' },
    ],
    onRequest(method, params) {
      if (method === 'tools/call' && params.name === 'pxs_read_rig') {
        const args = asRecord(params.arguments);
        const rig = args.rigId === 'cozy_48_pilot' ? cozyRig : sideRig;
        return {
          result: {
            content: [{ type: 'text', text: 'ok' }],
            structuredContent: { rig, source: { kind: 'builtin', id: String(args.rigId || rig.id || 'rig') } },
          },
        };
      }
      return undefined;
    },
  });
  harness.flushRaf(1);
  assert.equal(harness.rafPending(), 1, 'initial rig should have exactly one RAF loop');
  const sideCanvasW = harness.elements.get('canvas')!.width;
  harness.elements.get('rig-switcher-btn')!.dispatch('click');
  const cozyButton = findAllInTree(harness.elements.get('rig-switcher-menu')!, (el) => el.getAttribute('data-rig-key') === 'builtin:cozy_48_pilot')[0]!;
  assert.ok(cozyButton, 'expected cozy switcher button');
  cozyButton.dispatch('click');
  await harness.flush();
  harness.flushRaf(1);
  assert.equal(harness.rafPending(), 1, 'switching rigs must not leave the previous RAF loop running');
  harness.flushRaf(2);
  assert.equal(harness.rafPending(), 1, 'draining RAF callbacks must reschedule exactly one loop');
  assert.equal(harness.elements.get('timeline')!.children.length, cozyPlan.frameCount);
  assert.equal(harness.elements.get('frame-label')!.textContent, 'Frame 1 / ' + cozyPlan.frameCount);
  const cozyViewport = computeViewport(cozyRig);
  const canvas = harness.elements.get('canvas')!;
  assert.equal(canvas.width % cozyViewport.viewportW, 0, 'canvas width matches the newly loaded rig viewport');
  assert.equal(canvas.height % cozyViewport.viewportH, 0, 'canvas height matches the newly loaded rig viewport');
  assert.notEqual(canvas.width, sideCanvasW, 'canvas geometry updates to the selected rig, not stale geometry');
});

test('studio stops and clears the previous player when a selected rig has no actions', async () => {
  const sideRig = loadRig(SIDE_CHIBI_RIG_PATH);
  const emptyRig: RigBundle = { ...sideRig, id: 'empty_rig', actions: {} };
  const harness = await runStudio({
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane' },
    builtinRigs: [
      { id: 'side_chibi_64_mvp', label: 'Side Chibi 64', default: true },
      { id: 'empty_rig', label: 'Empty Rig' },
    ],
    onRequest(method, params) {
      if (method === 'tools/call' && params.name === 'pxs_read_rig') {
        const args = asRecord(params.arguments);
        const rig = args.rigId === 'empty_rig' ? emptyRig : sideRig;
        return { result: rigToolResult(rig, String(args.rigId || rig.id || 'rig')) };
      }
      return undefined;
    },
  });
  harness.flushRaf(1);
  assert.equal(harness.rafPending(), 1, 'initial rig should have exactly one RAF loop');
  harness.elements.get('rig-switcher-btn')!.dispatch('click');
  const emptyButton = findAllInTree(harness.elements.get('rig-switcher-menu')!, (el) => el.getAttribute('data-rig-key') === 'builtin:empty_rig')[0]!;
  assert.ok(emptyButton, 'expected empty rig switcher button');
  emptyButton.dispatch('click');
  await harness.flush();
  assert.equal(harness.elements.get('status')!.textContent, 'Error: rig has no actions');
  assert.equal(harness.rafPending(), 0, 'no-actions rig must stop the previous animation loop');
});

test('studio ignores stale load responses and stale errors after a newer selection wins', async () => {
  const cozyRig = loadRig(COZY_PILOT_RIG_PATH);
  const studioRig = loadRig(STUDIO_PILOT_RIG_PATH);
  const studioPlan = buildFramePlan(studioRig);
  const builtins = [
    { id: 'side_chibi_64_mvp', label: 'Side Chibi 64', default: true },
    { id: 'cozy_48_pilot', label: 'Cozy 48 Pilot' },
    { id: 'studio_64_pilot', label: 'Studio 64 Pilot' },
  ];
  let holdReads = false;
  const harness = await runStudio({
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane' },
    builtinRigs: builtins,
    holdRequest: (method, params) => holdReads && method === 'tools/call' && params.name === 'pxs_read_rig',
  });
  assert.equal(harness.elements.get('switcher-label')!.textContent, 'Side Chibi 64');
  assert.equal(specValue(harness, 'id'), 'side_chibi_64_mvp', 'raw rig id stays in Details');
  holdReads = true;
  const buttonFor = (target: Harness, id: string) => {
    if (target.elements.get('rig-switcher-menu')!.hidden) target.elements.get('rig-switcher-btn')!.dispatch('click');
    return findAllInTree(target.elements.get('rig-switcher-menu')!, (el) => el.getAttribute('data-rig-key') === `builtin:${id}`)[0];
  };
  const cozyButton = buttonFor(harness, 'cozy_48_pilot');
  const studioButton = buttonFor(harness, 'studio_64_pilot');
  assert.ok(cozyButton && studioButton);
  cozyButton.dispatch('click');
  studioButton.dispatch('click');
  const cozyRequest = findHeldRequest(harness, 'tools/call', (params) => asRecord(params.arguments).rigId === 'cozy_48_pilot');
  const studioRequest = findHeldRequest(harness, 'tools/call', (params) => asRecord(params.arguments).rigId === 'studio_64_pilot');
  deliverRpcResult(harness, studioRequest.id, rigToolResult(studioRig, 'studio_64_pilot'));
  await harness.flush();
  assert.equal(harness.elements.get('switcher-label')!.textContent, 'Studio 64 Pilot');
  assert.equal(harness.elements.get('timeline')!.children.length, studioPlan.frameCount);
  deliverRpcResult(harness, cozyRequest.id, rigToolResult(cozyRig, 'cozy_48_pilot'));
  await harness.flush();
  assert.equal(harness.elements.get('switcher-label')!.textContent, 'Studio 64 Pilot', 'stale success must not replace the newer rig');
  assert.equal(harness.elements.get('timeline')!.children.length, studioPlan.frameCount);
  assert.equal(harness.elements.get('status')!.textContent, '');

  holdReads = false;
  const errorHarness = await runStudio({
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane' },
    builtinRigs: builtins,
    holdRequest: (method, params) => holdReads && method === 'tools/call' && params.name === 'pxs_read_rig',
  });
  holdReads = true;
  const errorCozy = buttonFor(errorHarness, 'cozy_48_pilot');
  const errorStudio = buttonFor(errorHarness, 'studio_64_pilot');
  assert.ok(errorCozy && errorStudio);
  errorCozy.dispatch('click');
  errorStudio.dispatch('click');
  const staleErrorRequest = findHeldRequest(errorHarness, 'tools/call', (params) => asRecord(params.arguments).rigId === 'cozy_48_pilot');
  const newerRequest = findHeldRequest(errorHarness, 'tools/call', (params) => asRecord(params.arguments).rigId === 'studio_64_pilot');
  deliverRpcResult(errorHarness, newerRequest.id, rigToolResult(studioRig, 'studio_64_pilot'));
  await errorHarness.flush();
  assert.equal(errorHarness.elements.get('switcher-label')!.textContent, 'Studio 64 Pilot');
  deliverRpcError(errorHarness, staleErrorRequest.id, 'stale rig load failed');
  await errorHarness.flush();
  assert.equal(errorHarness.elements.get('switcher-label')!.textContent, 'Studio 64 Pilot', 'stale error must not clear the newer rig');
  assert.equal(errorHarness.elements.get('timeline')!.children.length, studioPlan.frameCount);
  assert.equal(errorHarness.elements.get('status')!.textContent, '');
});

test('file-viewer reuses one player when switching files', async () => {
  const sideRig = loadRig(SIDE_CHIBI_RIG_PATH);
  const cozyRig = loadRig(COZY_PILOT_RIG_PATH);
  const cozyPlan = buildFramePlan(cozyRig);
  const fileA = { name: 'hero.pxsrig', resourceUri: 'antigravity-file://uuid/hero.pxsrig' };
  const fileB = { name: 'cozy.pxsrig', resourceUri: 'antigravity-file://uuid/cozy.pxsrig' };
  const harness = await runFileViewer({
    hostContext: { displayMode: 'inline' },
    file: fileA,
    onRequest(method, params) {
      if (method === 'resources/read') {
        const rig = params.uri === fileB.resourceUri ? cozyRig : sideRig;
        return { result: { contents: [{ uri: params.uri, mimeType: 'application/octet-stream', blob: base64OfText(JSON.stringify(rig)) }] } };
      }
      return undefined;
    },
  });
  harness.flushRaf(1);
  assert.equal(harness.rafPending(), 1);
  harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { structuredContent: { file: fileB } } });
  await harness.flush();
  assert.equal(harness.elements.get('file-name')!.textContent, 'cozy.pxsrig');
  harness.flushRaf(1);
  assert.equal(harness.rafPending(), 1, 'switching files must not leave the previous RAF loop running');
  harness.flushRaf(2);
  assert.equal(harness.rafPending(), 1, 'draining RAF callbacks must reschedule exactly one loop');
  assert.equal(harness.elements.get('timeline')!.children.length, cozyPlan.frameCount);
  assert.equal(harness.elements.get('frame-label')!.textContent, 'Frame 1 / ' + cozyPlan.frameCount);
});

test('file-viewer ignores superseded read results and errors after rapid file switches', async () => {
  const sideRig = loadRig(SIDE_CHIBI_RIG_PATH);
  const cozyRig = loadRig(COZY_PILOT_RIG_PATH);
  delete cozyRig.defaultOutfit;
  const fileA = { name: 'hero.pxsrig', resourceUri: 'antigravity-file://uuid/hero.pxsrig' };
  const fileB = { name: 'cozy.pxsrig', resourceUri: 'antigravity-file://uuid/cozy.pxsrig' };
  const fileRig = (uri: string): RigBundle => (uri === fileA.resourceUri ? sideRig : cozyRig);
  let holdReads = true;
  const harness = await runFileViewer({
    hostContext: { 'com.google.antigravity/resources': { write: true } },
    file: fileA,
    holdRequest: (method) => holdReads && method === 'resources/read',
    onRequest(method, params) {
      if (method === 'resources/read') {
        return { result: fileContentsResult(String(params.uri), JSON.stringify(fileRig(String(params.uri)))) };
      }
      return undefined;
    },
  });
  const readA = findHeldRequest(harness, 'resources/read', (params) => params.uri === fileA.resourceUri);
  harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { structuredContent: { file: fileB } } });
  await harness.flush();
  const readB = findHeldRequest(harness, 'resources/read', (params) => params.uri === fileB.resourceUri);
  deliverRpcResult(harness, readB.id, fileContentsResult(fileB.resourceUri, JSON.stringify(cozyRig)));
  await harness.flush();
  assert.equal(harness.elements.get('file-name')!.textContent, 'cozy.pxsrig');
  assert.equal(specValue(harness, 'id'), 'cozy_48_pilot');
  deliverRpcResult(harness, readA.id, fileContentsResult(fileA.resourceUri, JSON.stringify(sideRig)));
  await harness.flush();
  assert.equal(harness.elements.get('file-name')!.textContent, 'cozy.pxsrig', 'stale read must not relabel the viewer');
  assert.equal(specValue(harness, 'id'), 'cozy_48_pilot');
  assert.notEqual(specValue(harness, 'id'), 'side_chibi_64_mvp');

  holdReads = false;
  assert.equal(harness.elements.get('save-outfit')!.disabled, true, 'cozy default outfit starts clean');
  harness.elements.get('outfit')!.value = 'cozy_tunic';
  harness.elements.get('outfit')!.dispatch('change');
  await harness.flush();
  harness.elements.get('save-outfit')!.dispatch('click');
  await harness.flush();
  assert.equal(harness.elements.get('save-status')!.textContent, 'Saved as default outfit', 'stale read must not trigger a disk-change abort');
  const writes = requestParams(harness, 'com.google.antigravity/resources/write');
  assert.equal(writes.length, 1);
  const written = JSON.parse(String(writes[0]!.text)) as RigBundle;
  assert.equal(written.id, 'cozy_48_pilot');
  assert.equal(written.defaultOutfit, 'cozy_tunic');

  holdReads = true;
  const errorHarness = await runFileViewer({
    hostContext: {},
    file: fileA,
    holdRequest: (method) => holdReads && method === 'resources/read',
    onRequest(method, params) {
      if (method === 'resources/read') {
        return { result: fileContentsResult(String(params.uri), JSON.stringify(fileRig(String(params.uri)))) };
      }
      return undefined;
    },
  });
  const errReadA = findHeldRequest(errorHarness, 'resources/read', (params) => params.uri === fileA.resourceUri);
  errorHarness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { structuredContent: { file: fileB } } });
  await errorHarness.flush();
  const errReadB = findHeldRequest(errorHarness, 'resources/read', (params) => params.uri === fileB.resourceUri);
  deliverRpcResult(errorHarness, errReadB.id, fileContentsResult(fileB.resourceUri, JSON.stringify(cozyRig)));
  await errorHarness.flush();
  deliverRpcError(errorHarness, errReadA.id, 'stale read failed');
  await errorHarness.flush();
  assert.equal(errorHarness.elements.get('status')!.textContent, '');
  assert.equal(errorHarness.elements.get('error')!.hidden, true, 'stale error must not show the error state');
  assert.equal(errorHarness.elements.get('stage')!.hidden, false);
  assert.equal(errorHarness.elements.get('file-name')!.textContent, 'cozy.pxsrig');
  assert.equal(specValue(errorHarness, 'id'), 'cozy_48_pilot');
});

test('studio falls back to built-in demo rigs when the explicit dir scan fails', async () => {
  const builtins = [
    { id: 'side_chibi_64_mvp', label: 'Side Chibi 64', default: true },
    { id: 'cozy_48_pilot', label: 'Cozy 48 Pilot' },
    { id: 'studio_64_pilot', label: 'Studio 64 Pilot' },
    { id: 'cozy_48_iso8', label: 'Cozy 48 ISO8' },
    { id: 'studio_64_iso8', label: 'Studio 64 ISO8' },
    { id: 'chibi_32_iso8', label: 'Chibi 32 ISO8' },
    { id: 'heroic_128_pilot', label: 'Heroic 128 Pilot' },
    { id: 'quad_pet_64_shiba', label: 'Quad Pet 64 Shiba' },
  ];
  let dirFailed = false;
  const harness = await runStudio({
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane' },
    onRequest(method, params) {
      if (method === 'tools/call' && params.name === 'pxs_list_rigs') {
        const args = asRecord(params.arguments);
        if (typeof args.dir === 'string') {
          dirFailed = true;
          return {
            result: {
              isError: true,
              content: [{ type: 'text', text: 'ERROR NOT_FOUND: dir: workspace rig directory not found' }],
            },
          };
        }
        const builtinRigs = dirFailed ? builtins : [];
        return { result: { content: [{ type: 'text', text: 'ok' }], structuredContent: { builtinRigs, workspaceRigs: [] } } };
      }
      return undefined;
    },
  });
  harness.elements.get('rig-switcher-btn')!.dispatch('click');
  assert.equal(findAllInTree(harness.elements.get('rig-switcher-menu')!, (el) => Boolean(el.getAttribute('data-rig-key')?.startsWith('builtin:'))).length, 0);
  harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/tool-input', params: { arguments: { dir: 'missing-dir' } } });
  harness.elements.get('refresh')!.dispatch('click');
  await harness.flush();
  const listCalls = requestParams(harness, 'tools/call').filter((params) => params.name === 'pxs_list_rigs');
  assert.equal(listCalls.filter((params) => asRecord(params.arguments).dir === 'missing-dir').length, 1);
  assert.equal(listCalls.filter((params) => asRecord(params.arguments).dir === undefined).length, 2, 'failed dir scan retries without dir');
  harness.elements.get('rig-switcher-btn')!.dispatch('click');
  assert.equal(findAllInTree(harness.elements.get('rig-switcher-menu')!, (el) => Boolean(el.getAttribute('data-rig-key')?.startsWith('builtin:'))).length, 8, 'built-in demo rigs still populate after dir error');
  const statusText = harness.elements.get('status')!.textContent;
  assert.match(statusText, /Directory scan error/);
  assert.match(statusText, /showing built-in demo rigs/);
  assert.doesNotMatch(statusText, /Live preview/);
});

test('ui/message payloads bound rig-controlled identifiers and strip control characters', async () => {
  const longAction = 'idle\n' + 'a'.repeat(400);
  const crafted: RigBundle = {
    schemaVersion: 'pxs-rig-character/1',
    id: 'evil\n\t' + 'x'.repeat(500),
    cell: 2,
    viewport: { width: 2, height: 2, baseOffsetY: 0 },
    actions: {
      [longAction]: {
        id: longAction,
        frameDurationMs: 100,
        loop: true,
        strip: {
          ...rawSprite(2, 2, [1, 0, 0, 0]),
          palette: [[0, 0, 0], [10, 20, 30]],
          luts: { original: [[0, 0, 0], [10, 20, 30]] },
        },
      },
    },
  };
  const preview = await runPreview({
    rig: crafted,
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'inline' },
  });
  preview.elements.get('use-in-project')!.dispatch('click');
  await preview.flush();
  preview.elements.get('refine-toggle')!.dispatch('click');
  preview.elements.get('refine-input')!.value = 'Make boots rounder';
  preview.elements.get('refine-send')!.dispatch('click');
  await preview.flush();
  const previewMessages = requestParams(preview, 'ui/message');
  assert.equal(previewMessages.length, 2);
  for (const payload of previewMessages) {
    assert.ok(Array.isArray(payload.content));
    const text = String(asRecord((payload.content as unknown[])[0]).text);
    assertBoundedMessageIdentifiers(text);
    assert.doesNotMatch(text, /[\u0000-\u001f]/);
  }
  const integrateText = String(asRecord((previewMessages[0]!.content as unknown[])[0]).text);
  assert.match(integrateText, /rigId=evil x/);
  assert.match(integrateText, /action=idle a/);
  const refineText = String(asRecord((previewMessages[1]!.content as unknown[])[0]).text);
  assert.match(refineText, /action=idle a/);
  assert.match(refineText, /Make boots rounder/);

  const studio = await runStudio({
    rig: crafted,
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane' },
  });
  studio.elements.get('use-in-project')!.dispatch('click');
  await studio.flush();
  studio.elements.get('refine-toggle')!.dispatch('click');
  studio.elements.get('refine-input')!.value = 'Make boots rounder';
  studio.elements.get('refine-send')!.dispatch('click');
  await studio.flush();
  const studioMessages = requestParams(studio, 'ui/message');
  assert.equal(studioMessages.length, 2);
  for (const payload of studioMessages) {
    assert.equal(payload.role, 'user');
    assert.ok(Array.isArray(payload.content));
    const text = String(asRecord((payload.content as unknown[])[0]).text);
    assertBoundedMessageIdentifiers(text);
    assert.doesNotMatch(text, /[\u0000-\u001f]/);
  }
});

test('shared player rejects oversized declared frame, strip, and viewport dimensions', () => {
  const pair = base64OfBytes([1, 1]);
  assert.throws(
    () => decodeIndices({ codec: 'rle-b64/1', indices: pair }, MAX_STRIP_PIXELS + 1),
    /exceeds the .* pixel limit/,
  );
  const runs = Buffer.alloc(140000);
  for (let i = 0; i < runs.length; i += 2) {
    runs[i] = 255;
    runs[i + 1] = 1;
  }
  assert.throws(
    () => decodeIndices({ codec: 'rle-b64/1', indices: runs.toString('base64') }),
    /RLE decoded length .* exceeds/,
  );
  const huge = base64OfBytes([1]);
  const oversizedRig: RigBundle = {
    schemaVersion: 'pxs-rig-character/1',
    cell: 5000,
    actions: { idle: { strip: { width: 5000, height: 5000, codec: 'raw-b64/1', indices: huge } } },
  };
  assert.throws(() => buildFramePlan(oversizedRig), /exceeds the 4096 pixel limit/);
  const tooManyFrames: RigBundle = {
    schemaVersion: 'pxs-rig-character/1',
    cell: 1,
    actions: { idle: { strip: { width: 5000, height: 1, codec: 'raw-b64/1', indices: huge } } },
  };
  assert.throws(() => buildFramePlan(tooManyFrames), /frame count 5000 exceeds/);
  const hugeOutfitFrame: RigBundle = {
    schemaVersion: 'pxs-rig-character/1',
    cell: 2,
    outfits: { tunic: { id: 'tunic', composition: 'complete' } },
    defaultOutfit: 'tunic',
    actions: {
      idle: {
        strip: { width: 2, height: 2, codec: 'raw-b64/1', indices: base64OfBytes([0, 0, 0, 0]) },
        outfits: { tunic: { frames: [{ width: 5000, height: 2, codec: 'raw-b64/1', indices: huge }] } },
      },
    },
  };
  assert.throws(() => buildFramePlan(hugeOutfitFrame), /sprite width 5000 exceeds the 4096 pixel limit/);
  assert.deepEqual(computeViewport({ viewport: { width: 999999, height: 999999, baseOffsetY: 999999 } }), {
    viewportW: MAX_VIEWPORT_DIMENSION,
    viewportH: MAX_VIEWPORT_DIMENSION,
    offsetY: MAX_VIEWPORT_DIMENSION,
  });
  const { factory } = createMemoryCanvasFactory();
  assert.throws(
    () => renderFramePlan({
      actionName: 'idle',
      directionKey: null,
      directionMirrored: false,
      outfit: '',
      composition: 'layered',
      lut: 'original',
      frameCount: 1,
      frameDuration: 100,
      loop: true,
      frameW: 5000,
      frameH: 2,
      source: 'base',
      outfitIds: [],
      frames: [{ width: 5000, height: 2, layers: [] }],
    }, factory),
    /frame width 5000 exceeds/,
  );
  const badVfx: VfxAsset = {
    schemaVersion: 'vfx-asset/1',
    id: 'bad',
    cell: 2,
    strip: { width: 2, height: 5000, codec: 'raw-b64/1', indices: huge },
  };
  assert.throws(() => decodeVfxAsset(badVfx, 'original', factory), /VFX strip height 5000 exceeds/);
});

test('built views are self-contained and free of external URLs', async () => {
  const views = await loadViews();
  for (const html of [views.previewCard, views.studio, views.fileViewer]) {
    assert.doesNotMatch(html, /https?:\/\//i);
    assert.ok(Buffer.byteLength(html, 'utf8') < 250 * 1024);
  }
});

test('decodeBase64 helpers round-trip bytes and UTF-8 text with an optional size cap', () => {
  assert.deepEqual([...decodeBase64(base64OfBytes([0, 1, 255]))], [0, 1, 255]);
  assert.equal(decodeBase64Text(base64OfText('pxs-rig')), 'pxs-rig');
  assert.throws(() => decodeBase64Text(base64OfText('too-large'), 3), /exceeding the 3 byte limit/);
});

// --- Task 1: Shared Pixel Atelier UI foundation, i18n, and build injection ---

const SHIBA_RIG_PATH = join(REPO_ROOT, 'packages', 'pipeline', 'rigs', 'quad_pet_64_shiba', 'rig.json');
const PILOT_RIG_PATH = join(REPO_ROOT, 'packages', 'pipeline', 'rigs', 'heroic_128_pilot', 'rig.json');
const HEROIC_256_RIG_PATH = join(REPO_ROOT, 'packages', 'pipeline', 'rigs', 'heroic_256_pilot', 'rig.json');
const MVP_ASSET_RIG_PATH = join(REPO_ROOT, 'packages', 'pipeline', 'rigs', 'side_chibi_64_mvp', 'rig.json');

test('shared i18n resolves hostContext.locale -> navigator.languages[0]/navigator.language and zh* maps to zh-CN', () => {
  assert.equal(resolveLocale('zh-CN', { language: 'en-US' }), 'zh-CN');
  assert.equal(resolveLocale('zh-TW', { language: 'en-US' }), 'zh-CN');
  assert.equal(resolveLocale('zh-Hans-SG'), 'zh-CN');
  assert.equal(resolveLocale('en-GB', { language: 'zh-CN' }), 'en-US');
  assert.equal(resolveLocale('fr-FR', { language: 'zh-CN' }), 'en-US');
  assert.equal(resolveLocale(undefined, { languages: ['zh-Hans-CN', 'en-US'], language: 'en-US' }), 'zh-CN');
  assert.equal(resolveLocale(undefined, { languages: [], language: 'zh-CN' }), 'zh-CN');
  assert.equal(resolveLocale('', { languages: ['ja-JP'], language: 'zh-CN' }), 'en-US');
  assert.equal(resolveLocale(undefined, { languages: ['en-US', 'zh-CN'] }), 'en-US');
  assert.equal(resolveLocale(undefined, { languages: undefined, language: undefined }), 'en-US');
});

test('shared i18n dictionaries stay in key parity and localize primary actions, tags, and variables', () => {
  assert.deepEqual(Object.keys(DICTIONARIES['zh-CN']).sort(), Object.keys(DICTIONARIES['en-US']).sort());
  assert.equal(translate('en-US', 'useInProject'), 'Use in Project');
  assert.equal(translate('zh-CN', 'useInProject'), '集成到项目');
  assert.equal(translate('en-US', 'refine'), 'Refine…');
  assert.equal(translate('zh-CN', 'refine'), '微调…');
  assert.equal(translate('zh-CN', 'saveDefaultOutfit'), '设为默认装扮');
  assert.equal(translate('zh-CN', 'reloadFile'), '重新加载');
  assert.equal(translate('en-US', 'chipSilhouette'), 'Silhouette');
  assert.equal(translate('zh-CN', 'chipColors'), '配色');
  assert.equal(translate('zh-CN', 'frameOf', { i: 2, n: 8 }), '帧 2 / 8');
  assert.equal(actionDisplayName('walk', 'zh-CN'), '行走');
  assert.equal(actionDisplayName('walk', 'en-US'), 'Walk');
  assert.equal(paletteDisplayName('original', 'zh-CN'), '原色');
  // Banned engineering noise never enters the shared dictionaries.
  for (const table of Object.values(DICTIONARIES)) {
    for (const value of Object.values(table)) {
      assert.doesNotMatch(value, /Live preview|unavailable in this view|LUT/);
    }
  }
});

test('createI18n switches dynamically and applyToDom leaves translate="no" technical params untouched', () => {
  const i18n = createI18n({ hostContext: { locale: 'en-US' }, navigatorLike: { language: 'zh-CN' } });
  assert.equal(i18n.locale, 'en-US');
  const seen: Locale[] = [];
  const unsubscribe = i18n.subscribe((locale) => seen.push(locale));
  i18n.applyHostContext({ locale: 'zh-CN' });
  assert.equal(i18n.locale, 'zh-CN');
  assert.deepEqual(seen, ['zh-CN']);
  unsubscribe();

  function fakeNode(key: string | null, translateAttr?: string) {
    const attrs: Record<string, string> = {};
    if (key) attrs['data-i18n'] = key;
    if (translateAttr) attrs.translate = translateAttr;
    return {
      attrs,
      textContent: 'original',
      getAttribute(name: string): string | null {
        return attrs[name] ?? null;
      },
      setAttribute(name: string, value: string): void {
        attrs[name] = String(value);
      },
    };
  }
  const label = fakeNode('useInProject');
  const skip = fakeNode('useInProject', 'no');
  markUntranslated(skip);
  assert.equal(skip.attrs.translate, 'no');
  const nodes = [label, skip];
  const root = {
    querySelectorAll(selector: string) {
      return selector === '[data-i18n]' ? nodes : [];
    },
  } as unknown as ParentNode;
  i18n.applyToDom(root);
  assert.equal(label.textContent, '集成到项目');
  assert.equal(skip.textContent, 'original');
  i18n.applyHostContext({ locale: 'en-US' });
  i18n.applyToDom(root);
  assert.equal(label.textContent, 'Use in Project');
});

test('shared JSON-RPC bridge posts JSON-RPC 2.0 envelopes and keeps ui/message payload contract exact', async () => {
  const posted: Array<Record<string, unknown>> = [];
  const listeners: Array<(event: { data: unknown }) => void> = [];
  const fakeWindow = {
    parent: {
      postMessage(message: Record<string, unknown>) {
        posted.push(message);
      },
    },
    addEventListener(type: string, listener: (event: { data: unknown }) => void) {
      if (type === 'message') listeners.push(listener);
    },
    removeEventListener(type: string, listener: (event: { data: unknown }) => void) {
      if (type !== 'message') return;
      const index = listeners.indexOf(listener);
      if (index >= 0) listeners.splice(index, 1);
    },
  };
  const bridge = new JsonRpcBridge({
    window: fakeWindow,
    setTimer: () => 1,
    clearTimer: () => undefined,
  });
  const deliver = (data: unknown) => {
    for (const listener of [...listeners]) listener({ data });
  };

  const pending = bridge.request<{ ok: boolean }>('tools/call', { name: 'pxs_read_rig', arguments: { rigId: 'side_chibi_64_mvp' } });
  assert.equal(posted.length, 1);
  const first = posted[0]!;
  assert.equal(first.jsonrpc, '2.0');
  assert.equal(first.method, 'tools/call');
  assert.equal(typeof first.id, 'number', 'bridge request id is numeric');
  assert.equal(first.id, 1);
  deliver({ jsonrpc: '2.0', method: 'ui/notifications/tool-input', params: { id: 999999 } });
  deliver({ jsonrpc: '2.0', id: first.id, result: { ok: true } });
  assert.deepEqual(await pending, { ok: true });

  const msgPromise = bridge.sendMessage('Adjust palette contrast');
  const msgWire = posted[posted.length - 1]!;
  assert.equal(msgWire.method, 'ui/message');
  assert.equal(msgWire.id, 2, 'bridge request ids auto-increment numerically');
  assert.deepEqual(msgWire.params, { role: 'user', content: [{ type: 'text', text: 'Adjust palette contrast' }] });
  assert.deepEqual(buildUserMessagePayload('x'), { role: 'user', content: [{ type: 'text', text: 'x' }] });
  deliver({ jsonrpc: '2.0', id: msgWire.id, result: { delivered: true } });
  assert.deepEqual(await msgPromise, { delivered: true });

  const failPromise = bridge.request('ui/message', buildUserMessagePayload('fail'));
  const failWire = posted[posted.length - 1]!;
  assert.equal(failWire.id, 3);
  deliver({ jsonrpc: '2.0', id: failWire.id, error: { code: -32603, message: 'Host denied message' } });
  await assert.rejects(failPromise, /Host denied message/);

  assert.equal(canSendChatMessage({ message: { text: {} } }, 'inline'), true);
  assert.equal(canSendChatMessage({ message: { text: {} } }, 'global'), false);
  assert.equal(canSendChatMessage({}, 'inline'), false);
  assert.equal(isHostWritableContext({ 'com.google.antigravity/resources': { write: true } }), true);
  assert.equal(isHostWritableContext({ 'com.google.antigravity/resources': {} }), false);
  assert.equal(sanitizeIdentifier('a\u0000b\nc' + 'x'.repeat(100), 12), 'a b cxxxx...');
  bridge.close();
  assert.equal(listeners.length, 0);
});

test('i18n auto-updates on bridge ui/notifications/host-context-changed', () => {
  const listeners: Array<(event: { data: unknown }) => void> = [];
  const fakeWindow = {
    parent: { postMessage() {} },
    addEventListener(type: string, listener: (event: { data: unknown }) => void) {
      if (type === 'message') listeners.push(listener);
    },
    removeEventListener() {},
  };
  const bridge = new JsonRpcBridge({ window: fakeWindow, setTimer: () => 1, clearTimer: () => undefined });
  const i18n = createI18n({ hostContext: { locale: 'en-US' }, navigatorLike: { languages: ['zh-CN'] } });
  assert.equal(i18n.t('useInProject'), 'Use in Project');
  bridge.onHostContextChanged((context) => i18n.applyHostContext(context, { languages: ['zh-CN'] }));
  for (const listener of listeners) {
    listener({ data: { jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { locale: 'zh-Hant-TW' } } });
  }
  assert.equal(i18n.locale, 'zh-CN');
  assert.equal(i18n.t('getCode'), '获取代码');
  for (const listener of listeners) {
    listener({ data: { jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { locale: 'en-US' } } });
  }
  assert.equal(i18n.t('useInProject'), 'Use in Project');
  bridge.close();
});

test('design tokens keep Light/Dark name parity and CSS passes purple, motion, and focus rules', () => {
  assert.deepEqual(Object.keys(LIGHT_TOKENS).sort(), Object.keys(DARK_TOKENS).sort());
  assert.equal(DARK_TOKENS.accent, '#e5a94c');
  assert.equal(LIGHT_TOKENS.accent, '#b87014');
  assert.match(SHARED_TOKENS_CSS, /:focus-visible/);
  assert.match(SHARED_TOKENS_CSS, /outline:\s*2px solid var\(--accent\)/);
  assert.match(SHARED_TOKENS_CSS, /@media \(prefers-reduced-motion: reduce\)/);
  assert.doesNotMatch(SHARED_TOKENS_CSS, /transition\s*:\s*all\b/i);

  const hexes = SHARED_TOKENS_CSS.match(/#[0-9a-fA-F]{6}(?![0-9a-fA-F])/g) || [];
  assert.ok(hexes.length > 10);
  for (const hex of hexes) {
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    let hue = 0;
    if (delta > 0) {
      if (max === r) hue = 60 * (((g - b) / delta) % 6);
      else if (max === g) hue = 60 * ((b - r) / delta + 2);
      else hue = 60 * ((r - g) / delta + 4);
    }
    if (hue < 0) hue += 360;
    const saturation = max === 0 ? 0 : delta / max;
    const isPurple = hue >= 255 && hue <= 315 && saturation > 0.25;
    assert.equal(isPurple, false, `purple tone found in shared CSS: ${hex} (hue ${hue})`);
  }
  const icon = iconSvg('info');
  assert.match(icon, /width="16" height="16"/);
  assert.match(icon, /stroke-width="1.5"/);
  assert.match(icon, /aria-hidden="true"/);
  assert.doesNotMatch(icon, /xmlns|https?:/);
});

test('stage materials default darkroom/paper, cycle via B order, pin on manual switch, and compute shoe-sole baseline', () => {
  assert.deepEqual([...STAGE_MATERIALS], ['darkroom', 'paper', 'alpha']);
  assert.equal(defaultStageMaterial('dark'), 'darkroom');
  assert.equal(defaultStageMaterial('light'), 'paper');
  assert.equal(nextStageMaterial('darkroom'), 'paper');
  assert.equal(nextStageMaterial('paper'), 'alpha');
  assert.equal(nextStageMaterial('alpha'), 'darkroom');

  const model = createStageModel({ theme: 'dark' });
  assert.equal(model.material, 'darkroom');
  model.setTheme('light');
  assert.equal(model.material, 'paper');
  assert.equal(model.pinned, false);
  model.setMaterial('alpha');
  model.setTheme('dark');
  assert.equal(model.material, 'alpha');
  assert.equal(model.pinned, true);
  assert.equal(model.cycle(), 'darkroom');

  const target: { dataset: Record<string, string>; attrs: Record<string, string>; vars: Record<string, string>; setAttribute(k: string, v: string): void; style: { setProperty(k: string, v: string): void } } = {
    dataset: {},
    attrs: {},
    vars: {},
    setAttribute(k, v) { this.attrs[k] = v; },
    style: { setProperty(k, v) { target.vars[k] = v; } },
  };
  const baseline = computeShoeSoleBaseline(loadRig(MVP_ASSET_RIG_PATH));
  assert.ok(baseline.footPct >= 40 && baseline.footPct <= 98);
  applyStageToElement(target, 'paper', baseline);
  assert.equal(target.dataset.backdrop, 'paper');
  assert.equal(target.attrs['data-backdrop'], 'paper');
  assert.match(target.vars['--pxs-ground-top']!, /%$/);
});

test('shortcut helper maps Space/Arrows/F/B/Esc and ignores text fields and modifiers', () => {
  assert.equal(resolveShortcutAction({ key: ' ' }), 'play-pause');
  assert.equal(resolveShortcutAction({ key: 'ArrowLeft' }), 'step-prev');
  assert.equal(resolveShortcutAction({ key: 'ArrowRight' }), 'step-next');
  assert.equal(resolveShortcutAction({ key: 'f' }), 'flip');
  assert.equal(resolveShortcutAction({ key: 'B' }), 'backdrop');
  assert.equal(resolveShortcutAction({ key: 'Escape' }), 'close');
  assert.equal(resolveShortcutAction({ key: 'b', metaKey: true }), null);
  const inputTarget = { tagName: 'INPUT' };
  assert.equal(resolveShortcutAction({ key: 'Space', target: inputTarget }), null);
  assert.equal(resolveShortcutAction({ key: ' ', target: inputTarget }), null);
  assert.equal(resolveShortcutAction({ key: 'B', target: { tagName: 'DIV', isContentEditable: true } }), null);
  assert.equal(resolveShortcutAction({ key: 'Escape', target: inputTarget }), 'close');
});

test('RGB palette extraction returns top-3 non-transparent non-outline LUT-mapped colors', () => {
  for (const path of [MVP_ASSET_RIG_PATH, SHIBA_RIG_PATH, PILOT_RIG_PATH]) {
    const rig = loadRig(path);
    const original = extractPaletteSwatches(rig, { lutName: 'original' });
    assert.equal(original.length, 3);
    const plan = buildFramePlan(rig, { lutName: 'original' });
    const frame0 = plan.frames[0]!;
    const main = frame0.layers.find((layer) => layer.kind === 'outfit') || frame0.layers[0]!;
    for (const rgb of original) {
      assert.equal(rgb.length, 3);
      assert.ok(rgb.every((channel) => channel >= 0 && channel <= 255));
      const inPalette = main.palette.some((entry) => entry[0] === rgb[0] && entry[1] === rgb[1] && entry[2] === rgb[2]);
      assert.ok(inPalette, `swatch ${rgb.join(',')} must belong to active LUT palette`);
    }
    assert.ok(rgbToCss(original[0]!).startsWith('rgb('));
    assert.match(rgbToHex(original[0]!), /^#[0-9a-f]{6}$/);
  }
  const rig = loadRig(MVP_ASSET_RIG_PATH);
  const basePlanPalette = extractPaletteSwatches(rig, { lutName: 'original' });
  const emberSwatches = extractPaletteSwatches(rig, { lutName: 'ember' });
  assert.notDeepEqual(emberSwatches, basePlanPalette, 'swatches must remap through the active LUT');

  // Pure salient-index selection skips transparent index and dark outline colors first.
  const syntheticPalette: Array<[number, number, number]> = [[0, 0, 0], [10, 10, 10], [200, 40, 40], [202, 41, 41], [30, 80, 220], [240, 200, 40]];
  const indices = [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5];
  const picked = pickSalientIndices(indices, syntheticPalette, 0, 3);
  assert.deepEqual(picked, [2, 4, 5], 'expected red, blue, yellow by salience without outline/transparent/near-duplicate');
});

test('8-direction compass hides for single-direction and keeps missing directions disabled/translucent', () => {
  assert.equal(buildCompassModel([]).hidden, true);
  assert.equal(buildCompassModel(['S']).hidden, true);
  assert.equal(renderCompassHtml(buildCompassModel(['S'])), '');

  const model = buildCompassModel(['S', 'SE', 'E', 'NE', 'N'], 'E');
  assert.equal(model.hidden, false);
  assert.deepEqual(model.missing, ['NW', 'W', 'SW']);
  const cells = model.cells.filter((cell) => cell.key !== null);
  assert.equal(cells.length, 8);
  assert.equal(cells.filter((cell) => cell.available && !cell.disabled).length, 5);
  assert.equal(cells.filter((cell) => !cell.available && cell.disabled && cell.translucent).length, 3);
  assert.equal(model.cells.find((cell) => cell.key === 'E')!.selected, true);
  assert.equal(selectCompassDirection(model, 'E'), 'E');
  assert.equal(selectCompassDirection(model, 'W'), null);

  const html = renderCompassHtml(model, { label: '方向' });
  assert.equal((html.match(/<button/g) || []).length, 8);
  assert.equal((html.match(/disabled/g) || []).length, 3);
  assert.equal((html.match(/translate="no"/g) || []).length, 8);
  assert.match(html, /aria-label="方向"/);
});

test('capability gating matches Pixel Atelier sample matrix and helm-over-gear suppression', () => {
  const chibi = buildCapabilityGating(loadRig(MVP_ASSET_RIG_PATH), { locale: 'zh-CN' });
  assert.equal(chibi.motion.kind, 'menu');
  assert.equal(chibi.motion.kind === 'menu' && chibi.motion.grouped, true);
  if (chibi.motion.kind === 'menu') {
    assert.deepEqual(chibi.motion.groups.map((group) => group.id), ['locomotion', 'combat', 'defense', 'reaction']);
    assert.equal(chibi.motion.groups.reduce((sum, group) => sum + group.items.length, 0), 14);
  }
  assert.equal(chibi.compass.hidden, true);
  assert.equal(chibi.outfit.visible, true);
  assert.equal(chibi.weapon.visible, true);
  assert.equal(chibi.headgear.visible, false);
  assert.equal(chibi.vfx.visible, true);

  const shiba = buildCapabilityGating(loadRig(SHIBA_RIG_PATH));
  assert.deepEqual(shiba.motion, { kind: 'static', visible: true, action: 'walk', label: 'Walk' });
  assert.equal(shiba.compass.hidden, false);
  assert.deepEqual(shiba.direction.available, ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW']);
  assert.equal(shiba.weapon.visible, true);
  assert.equal(shiba.headgear.visible, true);
  assert.equal(shiba.headgear.disabled, false);
  assert.equal(shiba.vfx.visible, false);

  const pilotRig = loadRig(PILOT_RIG_PATH);
  const pilot = buildCapabilityGating(pilotRig);
  assert.equal(pilot.motion.kind, 'static');
  assert.deepEqual(pilot.direction.available, ['S', 'E', 'N', 'W']);
  assert.equal(pilot.weapon.visible, false);
  assert.equal(pilot.vfx.visible, false);
  assert.equal(pilot.headgear.visible, true);
  assert.equal(pilot.headgear.disabled, false);

  const helmGate = buildHeadgearGate(pilotRig, { outfitName: 'paladin_helm_armor', locale: 'zh-CN' });
  assert.equal(helmGate.visible, true);
  assert.equal(helmGate.disabled, true);
  assert.equal(helmGate.forceOff, true);
  assert.equal(helmGate.suppressedByOutfit, true);
  assert.ok(helmGate.tip.length > 0 && helmGate.reasonText.length > 0);

  const suppressFlagRig = JSON.parse(JSON.stringify(pilotRig)) as RigBundle;
  suppressFlagRig.outfits!.paladin_armor!.suppressesHeadgear = true;
  const flagGate = buildHeadgearGate(suppressFlagRig, { outfitName: 'paladin_armor' });
  assert.equal(flagGate.disabled, true);
  assert.equal(flagGate.suppressedByOutfit, true);

  // 2..6 actions use an ungrouped menu.
  const midRig: RigBundle = { id: 'mid', actions: { idle: {}, walk: {}, run: {} } };
  const midMotion = buildCapabilityGating(midRig).motion;
  assert.equal(midMotion.kind === 'menu' && !midMotion.grouped, true);
});

test('offscreen 32x32 thumbnail helper renders nearest-neighbor frame 0 with bottom alignment', () => {
  const rig = loadRig(MVP_ASSET_RIG_PATH);
  const fit = computeThumbnailFit(64, 64, 32, 2);
  assert.ok(fit.dx >= 0 && fit.dy >= 0 && fit.dx + fit.dw <= 32 && fit.dy + fit.dh <= 32);

  interface DrawCall { source: unknown; dx: number; dy: number; dw: number; dh: number }
  const allCtx: Array<{ imageSmoothingEnabled: boolean; draws: DrawCall[] }> = [];
  const makeCanvas = (width: number, height: number) => {
    const record = { imageSmoothingEnabled: true, draws: [] as DrawCall[] };
    allCtx.push(record);
    const canvas = {
      width,
      height,
      toDataURL() {
        return 'data:image/png;base64,THUMB';
      },
      getContext() {
        return {
          get imageSmoothingEnabled() { return record.imageSmoothingEnabled; },
          set imageSmoothingEnabled(v: boolean) { record.imageSmoothingEnabled = v; },
          clearRect() {},
          putImageData() {},
          createImageData(w: number, h: number) {
            return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } as ImageData;
          },
          drawImage(source: unknown, dx: number, dy: number, dw: number, dh: number) {
            record.draws.push({ source, dx, dy, dw, dh });
          },
        };
      },
    };
    return canvas as unknown as CanvasLike & { __record: typeof record };
  };
  const targetCanvas = renderRigThumbnailCanvas(rig, { createCanvas: makeCanvas, size: 32 }) as unknown as { width: number; height: number } | null;
  assert.ok(targetCanvas, 'thumbnail canvas should render');
  assert.equal(targetCanvas!.width, 32);
  assert.equal(targetCanvas!.height, 32);
  const targetRecord = allCtx[allCtx.length - 1]!;
  assert.equal(targetRecord.imageSmoothingEnabled, false);
  assert.equal(targetRecord.draws.length, 1);
  const draw = targetRecord.draws[0]!;
  assert.ok(draw.dx >= 0 && draw.dy >= 0 && draw.dx + draw.dw <= 32 && draw.dy + draw.dh <= 32);
  const url = renderRigThumbnailDataUrl(rig, { createCanvas: makeCanvas, size: 32 });
  assert.equal(url, 'data:image/png;base64,THUMB');
});

test('relative path builder and Get Code drawer produce real relative HTML/JS/React snippets in sync', async () => {
  assert.equal(buildRelativeRigPath({ path: 'public/rigs/hero.pxsrig' }), './public/rigs/hero.pxsrig');
  assert.equal(buildRelativeRigPath({ path: './.pxs-gen/hero.pxsrig' }), './.pxs-gen/hero.pxsrig');
  assert.equal(buildRelativeRigPath({ source: { kind: 'path', id: 'rigs/hero.pxsrig', path: 'rigs/hero.pxsrig' } }), './rigs/hero.pxsrig');
  assert.equal(buildRelativeRigPath({ file: { name: 'sample_hero.pxsrig', resourceUri: 'antigravity-file://id/sample_hero.pxsrig' } }), './sample_hero.pxsrig');
  assert.equal(buildRelativeRigPath({ path: '../escape/rig.pxsrig' }), './escape/rig.pxsrig');
  assert.equal(
    buildCodeSnippets({ source: { kind: 'builtin', id: 'side_chibi_64_mvp' }, rigId: 'side_chibi_64_mvp', id: 'side_chibi_64_mvp' }).src,
    'builtin:side_chibi_64_mvp',
  );
  for (const input of [{ path: 'public/rigs/hero.pxsrig' }, { file: { name: 'hero.pxsrig' } }]) {
    const snippets = buildCodeSnippets({ ...input, id: 'hero', action: 'run', direction: 'E', palette: 'frost', outfit: 'adventurer_tunic', scale: 3 });
    assert.equal(snippets.html.includes('src="./'), true);
    assert.equal(snippets.js.includes('"./') || snippets.js.includes("'./"), true);
    assert.ok(snippets.react.includes('./'));
    for (const text of [snippets.html, snippets.js, snippets.react]) {
      assert.ok(!text.includes('/api/rigs/'), 'snippet must never reference /api/rigs/');
      assert.ok(text.includes('run'));
      assert.ok(text.includes('frost'));
      assert.ok(text.includes('adventurer_tunic'));
      assert.ok(text.includes('E'));
    }
    assert.ok(snippets.html.includes('scale="3"'));
    assert.ok(snippets.react.includes('scale={3}'));
  }

  const copied: string[] = [];
  const drawer = createCodeDrawer({ writeText: (text) => { copied.push(text); } });
  assert.equal(drawer.isOpen, false, 'Get Code drawer must be collapsed by default');
  drawer.openDrawer();
  assert.equal(drawer.isOpen, true);
  assert.deepEqual(drawer.tabs().map((tab) => tab.id), ['html', 'js', 'react']);
  drawer.setTab('react');
  const ctx = { path: 'public/rigs/hero.pxsrig', action: 'idle', direction: 'S', palette: 'original', outfit: '', scale: 2 };
  const copiedText = await drawer.copy(ctx);
  assert.equal(copied.length, 1);
  assert.equal(copiedText, drawer.activeSnippet(ctx));
  assert.ok(copiedText.includes('<pxs-rig'));
  drawer.close();
  assert.equal(drawer.isOpen, false);
});

test('Details model exposes monospace spec table and shortcuts without path leaks', () => {
  const model = buildDetailsModel({
    rig: loadRig(MVP_ASSET_RIG_PATH),
    path: 'packages/pipeline/rigs/side_chibi_64_mvp/rig.json',
    bytes: 20480,
    locale: 'zh-CN',
  });
  assert.equal(model.open, false);
  assert.equal(model.title, '详情');
  assert.ok(model.specs.length >= 7);
  assert.ok(model.specs.every((spec) => spec.translate === 'no' && spec.value.length > 0));
  assert.ok(model.specs.every((spec) => !spec.value.includes('/api/rigs/')));
  assert.ok(model.specs.some((spec) => spec.value === './packages/pipeline/rigs/side_chibi_64_mvp/rig.json'));
  assert.deepEqual(model.shortcuts.map((entry) => entry.keys[0]), ['Space', '←', 'F', 'B', 'Esc']);
});

test('Refine composer sends ui/message only after non-empty user text submission', async () => {
  const sent: Array<{ method: string; params: Record<string, unknown> }> = [];
  const composer = createRefineComposer({
    bridge: {
      async request(method: string, params?: unknown) {
        sent.push({ method, params: params as Record<string, unknown> });
        return { ok: true };
      },
    },
  });
  composer.open();
  composer.selectTag('motion');
  composer.toggleTag('colors');
  assert.equal(composer.tag, 'colors');
  assert.equal(composer.isOpen, true);
  assert.equal(sent.length, 0, 'expanding or choosing a tag must never send ui/message');
  assert.equal(await composer.submit({ rigId: 'hero' }), null);
  assert.equal(sent.length, 0, 'submitting without user text must never send ui/message');

  composer.selectTag('silhouette');
  composer.setText('  Make the boots rounder  ');
  await composer.submit({ rigLabel: 'hero.pxsrig', action: 'idle', palette: 'original' });
  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.method, 'ui/message');
  assert.deepEqual(Object.keys(sent[0]!.params).sort(), ['content', 'role']);
  assert.equal(sent[0]!.params.role, 'user');
  const content = sent[0]!.params.content as Array<{ type: string; text: string }>;
  assert.equal(content.length, 1);
  assert.equal(content[0]!.type, 'text');
  assert.ok(content[0]!.text.includes('Make the boots rounder'));
  assert.ok(content[0]!.text.includes('[Silhouette]'));
  assert.equal(composer.isOpen, false);
  assert.equal(composer.text, '');
  assert.equal(composer.tag, null);
  assert.equal(buildRefineMessage('   '), null);
});

test('built ui:// resources inline PXSStudioUI + PXSPlayer globals, shared tokens CSS, and pass vm smoke checks', async () => {
  const views = await loadViews();
  for (const [html, label] of [[views.previewCard, 'preview-card'], [views.studio, 'studio'], [views.fileViewer, 'file-viewer']] as const) {
    const styleMatch = html.match(/<style id="pxs-atelier-shared">([\s\S]*?)<\/style>/)!;
    assert.doesNotMatch(styleMatch[1]!, /#6d28d9|#a78bfa|transition\s*:\s*all\b/i);
    assert.ok(Buffer.byteLength(html, 'utf8') < 250 * 1024);
    const harness = await runView(html, { hostContext: { locale: 'zh-CN' } });
    const ctx = harness.context;
    assert.equal(vm.runInContext('typeof PXSStudioUI', ctx), 'object');
    assert.equal(vm.runInContext('typeof PXSPlayer.RigPlayer', ctx), 'function');
    assert.equal(vm.runInContext('typeof PXSStudioUI.RigPlayer', ctx), 'function', `${label} dedupes player into shared bundle`);
    assert.equal(vm.runInContext('PXSStudioUI.resolveLocale("zh-CN", { language: "en-US" })', ctx), 'zh-CN');
    assert.equal(vm.runInContext('PXSStudioUI.translate("zh-CN", "useInProject")', ctx), '集成到项目');
    assert.equal(vm.runInContext('PXSStudioUI.defaultStageMaterial("dark")', ctx), 'darkroom');
    assert.equal(vm.runInContext('PXSStudioUI.defaultStageMaterial("light")', ctx), 'paper');
    assert.equal(vm.runInContext('JSON.stringify(PXSStudioUI.buildUserMessagePayload("hi"))', ctx), '{"role":"user","content":[{"type":"text","text":"hi"}]}');
  }
});

// --- Task 2: Inline preview card Pixel Atelier contract ---

test('inline card removes legacy noise, purple hex, raw pre blocks, and ships under 250 KB', async () => {
  const views = await loadViews();
  const html = views.previewCard;
  assert.ok(Buffer.byteLength(html, 'utf8') < 250 * 1024, 'inline built resource stays below 250 KB');
  assert.doesNotMatch(html, /https?:\/\//i);
  assert.doesNotMatch(html, /Live preview|Chat feedback is unavailable in this view\.|id=["']metadata["']|#metadata/i);
  assert.doesNotMatch(html, /#6d28d9|#a78bfa/i);
  assert.doesNotMatch(html, /transition\s*:\s*all\b/i);
  const withoutScripts = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  assert.doesNotMatch(withoutScripts, /\bLUT\b/, 'no LUT label in view markup or CSS');
  assert.match(html, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(html, /:focus-visible/);

  const harness = await runPreview({ hostCapabilities: { message: {} }, hostContext: { displayMode: 'inline' } });
  const card = harness.elements.get('card')!;
  assert.equal(findAllInTree(card, (el) => el.tagName === 'PRE').length, 0, 'zero <pre> elements in inline card');
  assert.equal(harness.elements.get('metadata'), undefined);
  assert.equal(harness.elements.get('lut'), undefined);
  assert.equal(harness.elements.get('direction'), undefined, 'no legacy direction select');
  const visibleText = findAllInTree(card, (el) => isElementShown(el) && el.textContent.trim().length > 0)
    .map((el) => el.textContent)
    .join('\n');
  assert.doesNotMatch(visibleText, /\bLUT\b|Live preview|unavailable in this view|schemaVersion/);
});

test('inline omits Details popover while preserving compact 6-control-group structure', async () => {
  const harness = await runPreview({ hostCapabilities: { message: {} }, hostContext: { displayMode: 'inline' } });
  const { elements } = harness;
  assert.equal(elements.get('details-toggle'), undefined, 'Details button removed from pure preview-first inline card');
  assert.equal(elements.get('details-popover'), undefined, 'Details popover removed from pure preview-first inline card');
  const controlGroups = ['action-toggle', 'code-toggle', 'backdrop-cycle', 'transport-capsule', 'use-in-project', 'refine-toggle'];
  assert.equal(controlGroups.length, 6);
  for (const id of controlGroups) {
    assert.ok(elements.get(id), `primary control #${id} present`);
    assert.equal(elements.get(id)!.hidden, false, `primary control #${id} visible on chibi`);
  }
});

test('inline Get Code drawer is collapsed by default, relative-path synced across all 3 tabs, and copies', async () => {
  const harness = await runPreview({
    hostCapabilities: { message: {} },
    hostContext: { displayMode: 'inline' },
    source: { kind: 'path', id: 'public/rigs/hero.pxsrig', path: 'public/rigs/hero.pxsrig' },
  });
  const { elements } = harness;
  const drawer = elements.get('code-drawer')!;
  assert.equal(drawer.hidden, true, 'Get Code collapsed by default');
  elements.get('code-toggle')!.dispatch('click');
  assert.equal(drawer.hidden, false);

  const assertTab = (tabId: string, btnId: string) => {
    elements.get(btnId)!.dispatch('click');
    assert.equal(elements.get(btnId)!.getAttribute('aria-selected'), 'true');
    const text = elements.get('code-snippet')!.textContent;
    assert.ok(text.length > 0);
    assert.doesNotMatch(text, /\/api\/rigs\//);
    return text;
  };
  const htmlSnippet = assertTab('html', 'code-tab-html');
  assert.match(htmlSnippet, /^<pxs-rig /);
  assert.ok(htmlSnippet.includes('src="./public/rigs/hero.pxsrig"'), `html uses relative path: ${htmlSnippet}`);
  assert.equal(elements.get('code-path')!.textContent, './public/rigs/hero.pxsrig');

  const jsSnippet = assertTab('js', 'code-tab-js');
  assert.ok(jsSnippet.includes('./public/rigs/hero.pxsrig'));

  elements.get('code-tab-react')!.dispatch('click');
  const reactSnippet = elements.get('code-snippet')!.textContent;
  assert.ok(reactSnippet.includes('src="./public/rigs/hero.pxsrig"'), `react uses relative path: ${reactSnippet}`);
  assert.ok(reactSnippet.includes('scale={3}'), 'react snippet reflects default 3x auto-fit scale');

  // Sync with action switch.
  elements.get('action-toggle')!.dispatch('click');
  findAllInTree(elements.get('action-menu')!, (el) => el.dataset.action === 'run')[0]!.dispatch('click');
  await harness.flush();
  assert.ok(elements.get('code-snippet')!.textContent.includes('action="run"'), 'react snippet syncs action');

  elements.get('code-tab-html')!.dispatch('click');
  assert.ok(elements.get('code-snippet')!.textContent.includes('action="run"'));
  assert.ok(elements.get('code-snippet')!.textContent.includes('scale="3"'));

  elements.get('code-copy')!.dispatch('click');
  await harness.flush();
  assert.equal(harness.clipboard.length, 1);
  assert.ok(harness.clipboard[0]!.includes('./public/rigs/hero.pxsrig'));
  assert.equal(elements.get('code-copy')!.textContent, 'Copied');

  harness.dispatchKey('Escape');
  assert.equal(drawer.hidden, true, 'Esc closes Get Code');

  const builtin = await runPreview({ hostCapabilities: { message: {} }, hostContext: { displayMode: 'inline', locale: 'en-US' } });
  builtin.elements.get('code-toggle')!.dispatch('click');
  const builtinPathLabel = builtin.elements.get('code-path')!.textContent;
  assert.doesNotMatch(builtinPathLabel, /\.\//);
  assert.match(builtinPathLabel, /Built-in demo \(not a workspace file\)/);
  assert.match(builtinPathLabel, /builtin:side_chibi_64_mvp/);
  assert.doesNotMatch(builtin.elements.get('code-snippet')!.textContent, /\.\/side_chibi_64_mvp\.pxsrig|\/api\/rigs\//);
  assert.match(builtin.elements.get('code-snippet')!.textContent, /builtin:side_chibi_64_mvp/);

  builtin.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { locale: 'zh-CN' } });
  await builtin.flush();
  assert.match(builtin.elements.get('code-path')!.textContent, /内置示例（非工作区文件）/);
  assert.doesNotMatch(builtin.elements.get('code-path')!.textContent, /\.\//);

  const fileHarness = await runPreview({ hostCapabilities: { message: {} }, hostContext: { displayMode: 'inline' } });
  fileHarness.deliver({
    jsonrpc: '2.0',
    method: 'ui/notifications/tool-result',
    params: { structuredContent: { rig: loadRig(SIDE_CHIBI_RIG_PATH), source: { kind: 'path', path: 'out/hero.pxsrig' }, file: { name: 'hero.pxsrig' } } },
  });
  await fileHarness.flush();
  fileHarness.elements.get('code-toggle')!.dispatch('click');
  assert.equal(fileHarness.elements.get('code-path')!.textContent, './out/hero.pxsrig');
});

test('inline capability gating hides unused controls and keeps dir cycle compact for multi-direction rigs', async () => {
  const chibi = await runPreview({ hostCapabilities: { message: {} }, hostContext: { displayMode: 'inline' } });
  const ce = chibi.elements;
  assert.equal(ce.get('dir-cycle')!.hidden, true, 'single-direction hides dir cycle');
  assert.equal(ce.get('action-toggle')!.hidden, false);
  assert.equal(ce.get('action-static')!.hidden, true);
  assert.equal(visibleDisabledControls(ce.get('card')!).length, 0, 'side_chibi_64_mvp first paint has 0 disabled controls');

  ce.get('action-toggle')!.dispatch('click');
  const menu = ce.get('action-menu')!;
  assert.equal(menu.hidden, false);
  const groups = findAllInTree(menu, (el) => el.className === 'menu-group-label');
  assert.deepEqual(groups.map((g) => g.getAttribute('data-group')), ['locomotion', 'combat', 'defense', 'reaction']);
  assert.deepEqual(groups.map((g) => g.textContent), ['Locomotion', 'Combat', 'Defense', 'Reaction']);
  const actionButtons = findAllInTree(menu, (el) => el.tagName === 'BUTTON' && typeof el.dataset.action === 'string');
  assert.equal(actionButtons.length, 14, 'grouped menu exposes all 14 actions');

  const shiba = await runPreview({ rig: loadRig(SHIBA_RIG_PATH), hostCapabilities: { message: {} }, hostContext: { displayMode: 'inline' } });
  const se = shiba.elements;
  assert.equal(se.get('action-static')!.hidden, false, 'shiba shows static action pill');
  assert.equal(se.get('action-static')!.textContent, 'Walk');
  assert.equal(se.get('action-toggle')!.hidden, true);
  assert.equal(se.get('dir-cycle')!.hidden, false, 'shiba shows compact dir cycle');
  const d0 = se.get('dir-cycle')!.textContent;
  se.get('dir-cycle')!.dispatch('click');
  assert.notEqual(se.get('dir-cycle')!.textContent, d0, 'dir cycle advances direction');
});

test('inline Refine composer never sends before user text, then sends exact array ui/message payload', async () => {
  const harness = await runPreview({ hostCapabilities: { message: { text: {} } }, hostContext: { displayMode: 'inline' } });
  const { elements } = harness;
  const composer = elements.get('refine-composer')!;
  assert.equal(composer.hidden, true, 'Refine composer starts collapsed');
  assert.equal(elements.get('refine-toggle')!.textContent, 'Refine…');
  assert.equal(elements.get('use-in-project')!.textContent, 'Use in Project');

  elements.get('refine-toggle')!.dispatch('click');
  assert.equal(composer.hidden, false, 'Refine… expands composer');
  assert.equal(requestParams(harness, 'ui/message').length, 0, 'opening Refine… sends nothing');

  const tagLabels = ['silhouette', 'motion', 'colors', 'outfit'].map((id) => elements.get('refine-tag-' + id)!.textContent);
  assert.deepEqual(tagLabels, ['Silhouette', 'Motion', 'Colors', 'Outfit']);

  // Clicking quick tags alone must NOT send ui/message.
  elements.get('refine-tag-silhouette')!.dispatch('click');
  await harness.flush();
  assert.equal(elements.get('refine-tag-silhouette')!.getAttribute('aria-pressed'), 'true');
  assert.equal(requestParams(harness, 'ui/message').length, 0, 'tag selection alone sends no message');

  // Empty text submission also sends nothing.
  elements.get('refine-input')!.value = '   ';
  elements.get('refine-send')!.dispatch('click');
  await harness.flush();
  assert.equal(requestParams(harness, 'ui/message').length, 0, 'blank text submission sends no message');

  // Typing user text + clicking Send submits once with array payload.
  const input = elements.get('refine-input')!;
  input.value = 'Make the cape shorter';
  input.dispatch('input');
  elements.get('refine-send')!.dispatch('click');
  await harness.flush();
  let messages = requestParams(harness, 'ui/message');
  assert.equal(messages.length, 1);
  assert.equal(messages[0]!.role, 'user');
  assert.ok(Array.isArray(messages[0]!.content));
  const block = asRecord((messages[0]!.content as unknown[])[0]);
  assert.equal(block.type, 'text');
  assert.ok(String(block.text).includes('Make the cape shorter'));
  assert.ok(String(block.text).includes('[Silhouette]'));
  assert.ok(String(block.text).includes('action=idle'));
  assert.equal(composer.hidden, true, 'composer closes after successful send');

  // Enter key inside input submits text too.
  elements.get('refine-toggle')!.dispatch('click');
  elements.get('refine-tag-colors')!.dispatch('click');
  input.value = 'Try warmer tones';
  input.dispatch('input');
  input.dispatch('keydown', { key: 'Enter', preventDefault() {} });
  await harness.flush();
  messages = requestParams(harness, 'ui/message');
  assert.equal(messages.length, 2);
  const secondText = String(asRecord((messages[1]!.content as unknown[])[0]).text);
  assert.ok(secondText.includes('Try warmer tones'));
  assert.ok(secondText.includes('[Colors]'));
  assert.ok(Array.isArray(messages[1]!.content));
});

test('inline bilingual locale switches from hostContext, navigator fallback, and host-context-changed', async () => {
  const zh = await runPreview({
    hostCapabilities: { message: {} },
    hostContext: { displayMode: 'inline', locale: 'zh-CN' },
  });
  const ze = zh.elements;
  assert.equal(ze.get('use-in-project')!.textContent, '集成到项目');
  assert.equal(ze.get('refine-toggle')!.textContent, '微调…');
  assert.equal(ze.get('code-toggle')!.textContent, '获取代码');
  assert.equal(ze.get('refine-tag-silhouette')!.textContent, '轮廓');
  assert.equal(ze.get('refine-tag-motion')!.textContent, '动作');
  assert.equal(ze.get('refine-tag-colors')!.textContent, '配色');
  assert.equal(ze.get('refine-tag-outfit')!.textContent, '装扮');
  ze.get('action-toggle')!.dispatch('click');
  const zhGroups = findAllInTree(ze.get('action-menu')!, (el) => el.className === 'menu-group-label').map((el) => el.textContent);
  assert.deepEqual(zhGroups, ['移动', '战斗', '防御', '受击']);

  zh.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { locale: 'en-US' } });
  await zh.flush();
  assert.equal(ze.get('use-in-project')!.textContent, 'Use in Project');
  assert.equal(ze.get('refine-toggle')!.textContent, 'Refine…');
  assert.equal(ze.get('refine-tag-silhouette')!.textContent, 'Silhouette');
  const docLike = zh.context.document as { documentElement: StubElement };
  assert.equal(docLike.documentElement.lang, 'en-US');

  // navigator.languages[0] then navigator.language fallback when host locale is absent.
  const navZh = await runPreview({
    hostCapabilities: { message: {} },
    hostContext: { displayMode: 'inline' },
    navigatorLanguages: ['zh-Hant', 'en-US'],
    navigatorLanguage: 'en-US',
  });
  assert.equal(navZh.elements.get('use-in-project')!.textContent, '集成到项目');
  const navLang = await runPreview({
    hostCapabilities: { message: {} },
    hostContext: { displayMode: 'inline' },
    navigatorLanguage: 'zh-CN',
  });
  assert.equal(navLang.elements.get('refine-toggle')!.textContent, '微调…');
});

test('inline stage materials cycle via single backdrop button and B shortcut with theme defaults and pinning', async () => {
  const dark = await runPreview({ hostCapabilities: { message: {} }, hostContext: { displayMode: 'inline', theme: 'dark' } });
  assert.equal(dark.elements.get('stage')!.dataset.backdrop, 'darkroom', 'Dark theme defaults to darkroom');
  assert.equal(dark.elements.get('backdrop-cycle')!.getAttribute('data-material'), 'darkroom');
  assert.ok(dark.elements.get('stage')!.style['--pxs-ground-top']);

  dark.elements.get('backdrop-cycle')!.dispatch('click');
  assert.equal(dark.elements.get('stage')!.dataset.backdrop, 'paper');
  assert.equal(dark.elements.get('backdrop-cycle')!.getAttribute('data-material'), 'paper');
  dark.elements.get('backdrop-cycle')!.dispatch('click');
  assert.equal(dark.elements.get('stage')!.dataset.backdrop, 'alpha');
  // Manual switch is pinned across theme changes.
  dark.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { theme: 'light' } });
  await dark.flush();
  assert.equal(dark.elements.get('stage')!.dataset.backdrop, 'alpha', 'pinned backdrop survives theme change');

  // B cycles darkroom -> paper -> alpha from unpinned state.
  const fresh = await runPreview({ hostCapabilities: { message: {} }, hostContext: { displayMode: 'inline', theme: 'dark' } });
  fresh.dispatchKey('b');
  assert.equal(fresh.elements.get('stage')!.dataset.backdrop, 'paper');
  fresh.dispatchKey('B');
  assert.equal(fresh.elements.get('stage')!.dataset.backdrop, 'alpha');
  fresh.dispatchKey('b');
  assert.equal(fresh.elements.get('stage')!.dataset.backdrop, 'darkroom');

  const light = await runPreview({ hostCapabilities: { message: {} }, hostContext: { displayMode: 'inline', theme: 'light' } });
  assert.equal(light.elements.get('stage')!.dataset.backdrop, 'paper', 'Light theme defaults to warm paper');
  light.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { theme: 'dark' } });
  await light.flush();
  assert.equal(light.elements.get('stage')!.dataset.backdrop, 'darkroom', 'unpinned backdrop follows theme');
});

test('inline keyboard shortcuts Space/F/B/Esc work and ignore text input focus', async () => {
  const harness = await runPreview({ hostCapabilities: { message: {} }, hostContext: { displayMode: 'inline' } });
  const { elements } = harness;
  assert.equal(elements.get('play')!.textContent, 'Pause');
  harness.dispatchKey(' ');
  assert.equal(elements.get('play')!.textContent, 'Play');
  harness.dispatchKey('Spacebar');
  assert.equal(elements.get('play')!.textContent, 'Pause');

  harness.dispatchKey('f');
  assert.equal(elements.get('flip')!.getAttribute('aria-pressed'), 'true');
  harness.dispatchKey('F');
  assert.equal(elements.get('flip')!.getAttribute('aria-pressed'), 'false');

  // Typing Space in the Refine input must not toggle playback.
  elements.get('refine-toggle')!.dispatch('click');
  harness.dispatchKey(' ', { target: elements.get('refine-input')! });
  assert.equal(elements.get('play')!.textContent, 'Pause', 'Space in text input does not toggle playback');
  for (const key of ['f', 'F']) {
    harness.dispatchKey(key, { target: elements.get('refine-input')! });
    assert.equal(elements.get('flip')!.getAttribute('aria-pressed'), 'false', `${key} in text input does not flip`);
  }
  const backdropBeforeB = elements.get('stage')!.getAttribute('data-backdrop');
  harness.dispatchKey('b', { target: elements.get('refine-input')! });
  harness.dispatchKey('B', { target: elements.get('refine-input')! });
  assert.equal(elements.get('stage')!.getAttribute('data-backdrop'), backdropBeforeB, 'B in text input does not change backdrop');
  harness.dispatchKey('Escape', { target: elements.get('refine-input')! });
  assert.equal(elements.get('refine-composer')!.hidden, true);
});

// --- Task 3: Studio (aux_pane + global) Pixel Atelier contract ---

test('studio.html ships Pixel Atelier noise-free first paint under size and brand gates', async () => {
  const views = await loadViews();
  const html = views.studio;
  assert.ok(Buffer.byteLength(html, 'utf8') < 250 * 1024, 'studio built resource stays below 250 KB');
  assert.doesNotMatch(html, /https?:\/\//i, 'zero external URLs');
  assert.doesNotMatch(html, /#6d28d9|#a78bfa/i, 'zero purple hex');
  assert.doesNotMatch(html, /transition\s*:\s*all\b/i, 'zero transition: all');
  assert.doesNotMatch(html, /Live preview|Chat feedback is unavailable in this view\.|unavailable in this view|id=["']metadata["']|#metadata/i);
  assert.doesNotMatch(html, /<pre\b/i, 'no <pre> blocks anywhere in studio markup or templates');
  const withoutScripts = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  assert.doesNotMatch(withoutScripts, /\bLUT\b/, 'no LUT label in studio markup or CSS');
  assert.match(html, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(html, /:focus-visible/);

  const harness = await runStudio({ hostCapabilities: { message: { text: {} } }, hostContext: { displayMode: 'aux_pane' } });
  const app = harness.elements.get('app')!;
  assert.equal(findAllInTree(app, (el) => el.tagName === 'PRE').length, 0, '0 <pre> elements in live DOM tree');
  assert.equal(harness.elements.get('metadata'), undefined);
  assert.equal(harness.elements.get('lut'), undefined, 'no legacy LUT select');
  assert.equal(harness.elements.get('direction'), undefined, 'no legacy native direction select');
  const visibleText = findAllInTree(app, (el) => isElementShown(el) && el.children.length === 0 && el.textContent.trim().length > 0)
    .map((el) => el.textContent)
    .join('\n');
  assert.doesNotMatch(visibleText, /\bLUT\b|Live preview|unavailable in this view|schemaVersion/);
});

test('aux_pane top-bar rig switcher shows pixel avatar and popover menu instead of a stacked list', async () => {
  const sideRig = loadRig(SIDE_CHIBI_RIG_PATH);
  const cozyRig = loadRig(COZY_PILOT_RIG_PATH);
  const harness = await runStudio({
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane' },
    workspaceRigs: [{ id: 'hero-ws', path: 'public/rigs/hero.pxsrig', label: 'Hero Rig' }],
    builtinRigs: [
      { id: 'side_chibi_64_mvp', label: 'Side Chibi 64', default: true },
      { id: 'cozy_48_pilot', label: 'Cozy 48 Pilot' },
    ],
    onRequest(method, params) {
      if (method === 'tools/call' && params.name === 'pxs_read_rig') {
        const args = asRecord(params.arguments);
        const rig = args.rigId === 'cozy_48_pilot' ? cozyRig : sideRig;
        const source = typeof args.path === 'string'
          ? { kind: 'path', id: args.path, path: args.path }
          : { kind: 'builtin', id: String(args.rigId || rig.id || 'rig') };
        return { result: { content: [{ type: 'text', text: 'ok' }], structuredContent: { rig, source } } };
      }
      return undefined;
    },
  });
  await harness.flush();
  const { elements } = harness;
  assert.equal(elements.get('library'), undefined, 'no stacked library list exists in Wave 16 aux_pane');
  assert.equal(isElementShown(elements.get('aux-switcher')!), true);
  const menu = elements.get('rig-switcher-menu')!;
  assert.equal(isElementShown(menu), false, 'switcher popover menu starts collapsed (no stacked menu wall)');

  // Switcher lives inside the 44px top bar, above the stage.
  const switcher = elements.get('aux-switcher')!;
  assert.equal(switcher.parentNode?.parentNode?.id, 'topbar', 'switcher sits directly in the top bar');
  const avatar = elements.get('switcher-avatar')!;
  assert.equal(avatar.getAttribute('data-thumb-rendered'), 'true', 'pixel avatar rendered from real rig frame 0');
  assert.ok(avatar.draws.length > 0, 'avatar canvas received drawn sprite pixels');

  const btn = elements.get('rig-switcher-btn')!;
  assert.equal(btn.getAttribute('aria-expanded'), 'false');
  btn.dispatch('click');
  assert.equal(menu.hidden, false, 'one click opens switcher menu');
  assert.equal(btn.getAttribute('aria-expanded'), 'true');
  const groupLabels = findAllInTree(menu, (el) => el.className === 'menu-group-label').map((el) => el.textContent);
  assert.deepEqual(groupLabels, ['Your Project', 'Starter Demos'], 'project rigs grouped before starter demos');
  const items = findAllInTree(menu, (el) => el.tagName === 'BUTTON' && typeof el.dataset.rigKey === 'string');
  assert.equal(items[0]!.dataset.rigKey, 'path:public/rigs/hero.pxsrig', 'first switcher entry is the workspace project rig');

  harness.dispatchKey('Escape');
  assert.equal(menu.hidden, true, 'Esc closes switcher menu without switching rig');

  btn.dispatch('click');
  const reopenedItems = findAllInTree(elements.get('rig-switcher-menu')!, (el) => el.tagName === 'BUTTON' && el.getAttribute('data-rig-key') === 'builtin:cozy_48_pilot');
  assert.equal(reopenedItems.length, 1);
  reopenedItems[0]!.dispatch('click');
  await harness.flush();
  assert.equal(elements.get('rig-switcher-menu')!.hidden, true, 'choosing a rig closes the switcher menu');
  assert.equal(elements.get('switcher-label')!.textContent, 'Cozy 48 Pilot');
  assert.equal(elements.get('rig-switcher-btn')!.getAttribute('aria-expanded'), 'false');
});

test('Global Hub (data-mode="global") renders 4 skills, 19 live VFX, 8 templates, 14 actions, 4 LUT strips with zero project stage in empty cwd', async () => {
  const views = await loadViews();
  assert.ok(Buffer.byteLength(views.studio, 'utf8') < 250 * 1024, 'studio.html must stay < 250 KB');
  assert.ok(!/transition\s*:\s*all\b/i.test(views.studio), 'studio.html must not use transition: all');
  assert.ok(!/#(?:6d28d9|a78bfa|7c3aed|8b5cf6)\b/i.test(views.studio), 'studio.html must not contain purple hexes');

  const harness = await runStudio({
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'global', theme: 'dark', locale: 'en-US' },
    workspaceRigs: [],
    builtinRigs: [],
  });
  await harness.flush();
  const { elements } = harness;
  assert.equal(elements.get('app')!.getAttribute('data-mode'), 'global');
  assert.equal(elements.get('hub')!.hidden, false, 'Global Hub visible');
  assert.equal(elements.get('hub-brand')!.hidden, false, 'Hub brand bar visible');
  assert.equal(elements.get('body-wrap')!.hidden, true, 'project stage/library hidden');
  assert.equal(elements.get('copilot-footer')!.hidden, true, 'no chat bar in global');
  assert.equal(elements.get('status')!.textContent, '', 'zero workspace error in empty cwd=/tmp');
  assert.equal(elements.get('hub-version')!.textContent, SERVER_VERSION);
  assert.equal(elements.get('hub-pipelines-grid')!.children.length, 2, '2 creation pipeline cards');
  assert.equal(elements.get('hub-modular-grid')!.children.length, 2, '2 modular 64x64 recipe cards');
  assert.equal(elements.get('hub-skills-grid')!.children.length, 4, '4 skill quick cards');
  assert.equal(elements.get('hub-vfx-grid')!.children.length, 19, '19 live animated VFX cards');
  const tmplGroups = elements.get('hub-tmpl-grid')!.children;
  assert.deepEqual(
    tmplGroups.map((el) => el.getAttribute('data-template-group')),
    ['side2', 'dir4', 'dir8'],
    '3 direction-mode starter template groups',
  );
  assert.deepEqual(
    tmplGroups.map((grp) => findAllInTree(grp, (el) => Boolean(el.getAttribute('data-template-id'))).length),
    [1, 4, 4],
    'starter cards grouped as 1 side2 + 4 dir4 + 4 dir8',
  );
  const allTmplCards = findAllInTree(elements.get('hub-tmpl-grid')!, (el) => Boolean(el.getAttribute('data-template-id')));
  assert.equal(allTmplCards.length, 9, '9 starter template cards');
  assert.equal(elements.get('hub-actions-list')!.children.length, 14, '14 action category rows');
  assert.equal(elements.get('hub-luts-list')!.children.length, 4, '4 shared LUT swatch strips');
  assert.equal(requestParams(harness, 'tools/call').filter((p) => p.name === 'pxs_list_rigs').length, 0, 'global never scans workspace rigs');
  assert.ok(requestParams(harness, 'tools/call').some((p) => p.name === 'pxs_read_rig'), 'templates load lazily via pxs_read_rig');
  assert.ok(requestParams(harness, 'tools/call').some((p) => p.name === 'pxs_read_rig' && asRecord(p.arguments).includeVfxBank === true), 'vfx-bank/1 loads on demand via pxs_read_rig');

  // Copy skill starter prompt
  const firstSkillCopy = findAllInTree(elements.get('hub-skills-grid')!.children[0]!, (el) => el.tagName === 'BUTTON')[0]!;
  firstSkillCopy.dispatch('click');
  await harness.flush();
  assert.equal(harness.clipboard.length, 1);
  assert.match(harness.clipboard[0]!, /pxs-create/);
  assert.equal(elements.get('hub-toast')!.hidden, false);

  // VFX filter + inspector modal + slow-mo + backdrop + copy ID / bind JSON
  const onceFilter = findAllInTree(elements.get('hub-vfx-filters')!, (el) => el.getAttribute('data-vfx-filter') === 'once')[0]!;
  onceFilter.dispatch('click');
  const onceCount = elements.get('hub-vfx-grid')!.children.length;
  assert.ok(onceCount > 0 && onceCount < 19, `once filter narrows 19 VFX -> ${onceCount}`);
  const allFilter = findAllInTree(elements.get('hub-vfx-filters')!, (el) => el.getAttribute('data-vfx-filter') === 'all')[0]!;
  allFilter.dispatch('click');
  assert.equal(elements.get('hub-vfx-grid')!.children.length, 19);

  elements.get('hub-vfx-grid')!.children[0]!.dispatch('click');
  assert.equal(elements.get('vfx-modal')!.hidden, false, 'VFX inspector modal opens');
  elements.get('vfx-speed-toggle')!.dispatch('click');
  assert.equal(elements.get('vfx-speed-toggle')!.textContent, '0.5×');
  elements.get('vfx-bd-toggle')!.dispatch('click');
  assert.equal(elements.get('vfx-modal-stage')!.getAttribute('data-backdrop'), 'paper');
  elements.get('vfx-copy-id')!.dispatch('click');
  await harness.flush();
  elements.get('vfx-copy-bind')!.dispatch('click');
  await harness.flush();
  assert.match(harness.clipboard[harness.clipboard.length - 1]!, /"vfxId"/);
  harness.dispatchKey('Escape');
  assert.equal(elements.get('vfx-modal')!.hidden, true, 'Esc closes VFX modal');

  // Starter template modal + reference badge + Prompt/CLI copy
  const firstTmplCard = findAllInTree(elements.get('hub-tmpl-grid')!, (el) => Boolean(el.getAttribute('data-template-id')))[0]!;
  firstTmplCard.dispatch('click');
  assert.equal(elements.get('tmpl-modal')!.hidden, false, 'template preview modal opens');
  assert.equal(elements.get('tmpl-modal-badge')!.textContent, 'Starter reference');
  assert.match(elements.get('tmpl-modal-cli')!.textContent, /^npx -y @pxs-gen\/cli rig starter --id [a-z0-9_]+ --out public\/rigs\/[a-z0-9_]+ --with-vfx$/);
  elements.get('tmpl-copy-cli')!.dispatch('click');
  await harness.flush();
  assert.match(harness.clipboard[harness.clipboard.length - 1]!, /rig starter --id [a-z0-9_]+ --out public\/rigs\/[a-z0-9_]+ --with-vfx/);
  elements.get('tmpl-copy-prompt')!.dispatch('click');
  await harness.flush();
  assert.match(harness.clipboard[harness.clipboard.length - 1]!, /pxs-create/);
  elements.get('overlay-scrim')!.dispatch('click');
  assert.equal(elements.get('tmpl-modal')!.hidden, true, 'scrim closes template modal');

  // Live bilingual switch + mode switch to aux_pane
  harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { locale: 'zh-CN' } });
  await harness.flush();
  assert.equal(elements.get('hub-title')!.textContent, 'PXS 全局工具箱');
  assert.deepEqual(
    findAllInTree(elements.get('hub-tmpl-grid')!, (el) => el.className === 'hub-tmpl-group-title').map((el) => el.textContent),
    ['横版两向', '四向', '八向'],
    'zh-CN group headings match side2 / dir4 / dir8',
  );
  harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { displayMode: 'aux_pane' } });
  await harness.flush();
  assert.equal(elements.get('app')!.getAttribute('data-mode'), 'aux_pane');
  assert.equal(elements.get('hub')!.hidden, true);
  assert.equal(elements.get('body-wrap')!.hidden, false);
  assert.equal(elements.get('copilot-footer')!.hidden, false);
  harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { displayMode: 'global' } });
  await harness.flush();
  assert.equal(elements.get('app')!.getAttribute('data-mode'), 'global');
  assert.equal(elements.get('hub')!.hidden, false);
  assert.equal(elements.get('copilot-footer')!.hidden, true);
});

test('studio capability gating shows 0 dead controls on chibi and gates shiba and pilot matrices', async () => {
  const chibi = await runStudio({ hostCapabilities: { message: {} }, hostContext: { displayMode: 'aux_pane' } });
  const ce = chibi.elements;
  assert.equal(ce.get('direction-group')!.hidden, true, 'single-direction rig hides direction group');
  assert.equal(ce.get('compass')!.children.length, 0, 'no disabled compass cells rendered for single-direction rig');
  assert.equal(ce.get('headgear-group')!.hidden, true, 'chibi has no headgear');
  assert.equal(ce.get('weapon-group')!.hidden, false);
  assert.equal(ce.get('vfx-toggle')!.hidden, false);
  assert.equal(ce.get('outfit-group')!.hidden, false);
  assert.equal(ce.get('action-toggle')!.hidden, false);
  assert.equal(ce.get('action-static')!.hidden, true);
  assert.equal(visibleDisabledControls(ce.get('app')!).filter((el) => el.id !== 'zoom-out' && el.id !== 'zoom-in').length, 0, 'side_chibi_64_mvp has 0 visible dead/disabled capability controls');

  ce.get('action-toggle')!.dispatch('click');
  const menu = ce.get('action-menu')!;
  assert.equal(menu.hidden, false);
  const groups = findAllInTree(menu, (el) => el.className === 'menu-group-label');
  assert.deepEqual(groups.map((g) => g.getAttribute('data-group')), ['locomotion', 'combat', 'defense', 'reaction']);
  assert.deepEqual(groups.map((g) => g.textContent), ['Locomotion', 'Combat', 'Defense', 'Reaction']);
  assert.equal(findAllInTree(menu, (el) => el.tagName === 'BUTTON' && typeof el.dataset.action === 'string').length, 14);

  const paletteBtns = ce.get('palette-group')!.children.filter((el) => el.tagName === 'BUTTON');
  assert.equal(paletteBtns.length, 4, 'four palette choices');
  for (const pbtn of paletteBtns) {
    const dots = findAllInTree(pbtn, (el) => el.tagName === 'I');
    assert.equal(dots.length, 3, 'each palette button shows 3 extracted RGB dots');
    for (const dot of dots) {
      assert.match(dot.style.background, /^rgb\(\d+, \d+, \d+\)$/);
      assert.ok(dot.dataset.rgb);
    }
    assert.doesNotMatch(pbtn.textContent, /LUT/);
  }

  // Shiba: 1 action static pill, 8/8 compass (5 authored + 3 mirrored), no VFX.
  const shiba = await runStudio({ rig: loadRig(SHIBA_RIG_PATH), hostCapabilities: { message: {} }, hostContext: { displayMode: 'aux_pane' } });
  const se = shiba.elements;
  assert.equal(se.get('action-toggle')!.hidden, true);
  assert.equal(se.get('action-static')!.hidden, false);
  assert.equal(se.get('action-static')!.textContent, 'Walk');
  assert.equal(se.get('direction-group')!.hidden, false);
  const shibaCells = findAllInTree(se.get('compass')!, (el) => el.tagName === 'BUTTON');
  assert.equal(shibaCells.length, 8);
  assert.equal(shibaCells.filter((c) => !c.disabled).length, 8);
  assert.equal(shibaCells.filter((c) => c.disabled).length, 0);
  const shibaWest = shibaCells.find((c) => c.getAttribute('data-dir') === 'W')!;
  assert.equal(shibaWest.getAttribute('data-mirrored-from'), 'E');
  assert.match(shibaWest.title, /Mirrored from E/);
  assert.equal(shibaCells.find((c) => c.getAttribute('data-dir') === 'SW')!.getAttribute('data-mirrored-from'), 'SE');
  assert.equal(shibaCells.find((c) => c.getAttribute('data-dir') === 'NW')!.getAttribute('data-mirrored-from'), 'NE');
  assert.equal(se.get('vfx-toggle')!.hidden, true, 'shiba hides VFX toggle');
  assert.equal(se.get('weapon-group')!.hidden, false);
  assert.equal(se.get('headgear-group')!.hidden, false);
  assert.deepEqual(se.get('weapon-select')!.children.map((o) => o.value), ['', 'mini_pack', 'spirit_bell'], 'shiba exposes ALL weapons');
  const east = shibaCells.find((c) => c.getAttribute('data-dir') === 'E')!;
  east.dispatch('click');
  await shiba.flush();
  assert.equal(findAllInTree(se.get('compass')!, (el) => el.getAttribute('data-dir') === 'E')[0]!.getAttribute('aria-pressed'), 'true');
  shibaWest.dispatch('click');
  await shiba.flush();
  assert.equal(findAllInTree(se.get('compass')!, (el) => el.getAttribute('data-dir') === 'W')[0]!.getAttribute('aria-pressed'), 'true');

  // Pilot: static pill, 4/8 compass (S/E/N + mirrored W), no weapon/VFX, full-head outfit suppresses headgear with visible reason.
  const pilot = await runStudio({ rig: loadRig(PILOT_RIG_PATH), hostCapabilities: { message: {} }, hostContext: { displayMode: 'aux_pane' } });
  const pe = pilot.elements;
  assert.equal(pe.get('action-static')!.hidden, false);
  assert.equal(pe.get('weapon-group')!.hidden, true, 'pilot has no weapon');
  assert.equal(pe.get('vfx-toggle')!.hidden, true, 'pilot hides VFX');
  const pilotCells = findAllInTree(pe.get('compass')!, (el) => el.tagName === 'BUTTON');
  assert.equal(pilotCells.filter((c) => !c.disabled).length, 4);
  assert.equal(pilotCells.filter((c) => c.disabled).length, 4);
  assert.equal(pilotCells.find((c) => c.getAttribute('data-dir') === 'W')!.getAttribute('data-mirrored-from'), 'E');
  assert.equal(pe.get('headgear-group')!.hidden, false);
  assert.equal(pe.get('headgear-select')!.disabled, false);
  assert.equal(pe.get('headgear-reason')!.hidden, true);

  pe.get('outfit')!.value = 'paladin_helm_armor';
  pe.get('outfit')!.dispatch('change');
  await pilot.flush();
  assert.equal(pe.get('headgear-select')!.disabled, true, 'full-head outfit disables headgear');
  assert.equal(pe.get('headgear-select')!.value, '');
  assert.equal(pe.get('headgear-reason')!.hidden, false, 'visible helm-over-gear reason rendered');
  assert.ok(pe.get('headgear-reason')!.textContent.length > 0);

  pe.get('outfit')!.value = 'paladin_armor';
  pe.get('outfit')!.dispatch('change');
  await pilot.flush();
  assert.equal(pe.get('headgear-select')!.disabled, false);
  assert.equal(pe.get('headgear-reason')!.hidden, true);
});

test('studio Get Code drawer is collapsed by default and emits synced ./ relative paths for workspace rigs', async () => {
  const sideRig = loadRig(SIDE_CHIBI_RIG_PATH);
  const harness = await runStudio({
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane' },
    workspaceRigs: [{ id: 'ws-hero', path: 'public/rigs/hero.pxsrig', label: 'Hero' }],
    builtinRigs: [{ id: 'side_chibi_64_mvp', label: 'Side Chibi 64', default: true }],
    onRequest(method, params) {
      if (method === 'tools/call' && params.name === 'pxs_read_rig') {
        const args = asRecord(params.arguments);
        const isPath = typeof args.path === 'string';
        return {
          result: {
            content: [{ type: 'text', text: 'ok' }],
            structuredContent: {
              rig: sideRig,
              source: isPath ? { kind: 'path', id: args.path, path: args.path } : { kind: 'builtin', id: String(args.rigId || 'side_chibi_64_mvp') },
            },
          },
        };
      }
      return undefined;
    },
  });
  const { elements } = harness;
  const drawer = elements.get('code-drawer')!;
  assert.equal(drawer.hidden, true, 'Get Code drawer starts collapsed');

  // Opening studio via pxs_open_studio path focuses the workspace rig through tool-result.
  harness.deliver({
    jsonrpc: '2.0',
    method: 'ui/notifications/tool-result',
    params: {
      structuredContent: {
        builtinRigs: [{ id: 'side_chibi_64_mvp', label: 'Side Chibi 64', default: true }],
        workspaceRigs: [{ id: 'ws-hero', path: 'public/rigs/hero.pxsrig', label: 'Hero' }],
        path: 'public/rigs/hero.pxsrig',
      },
    },
  });
  await harness.flush();
  assert.equal(elements.get('switcher-label')!.textContent, 'Hero', 'focused workspace path shows friendly workspace label');
  assert.equal(specValue(harness, 'id'), sideRig.id, 'raw rig id remains in Details for workspace rig');
  elements.get('rig-switcher-btn')!.dispatch('click');
  assert.equal(findAllInTree(elements.get('rig-switcher-menu')!, (el) => el.getAttribute('data-rig-key') === 'path:public/rigs/hero.pxsrig')[0]!.getAttribute('aria-selected'), 'true');
  harness.dispatchKey('Escape');

  elements.get('code-toggle')!.dispatch('click');
  assert.equal(drawer.hidden, false, 'one click opens Get Code');
  assert.equal(elements.get('code-toggle')!.getAttribute('aria-expanded'), 'true');
  assert.equal(elements.get('code-path')!.textContent, './public/rigs/hero.pxsrig');

  const labels: string[] = [];
  for (const [tabId, id] of [['html', 'code-tab-html'], ['js', 'code-tab-js'], ['react', 'code-tab-react']] as const) {
    elements.get(id)!.dispatch('click');
    const text = elements.get('code-snippet')!.textContent;
    labels.push(elements.get(id)!.textContent);
    assert.ok(text.includes('./public/rigs/hero.pxsrig'), `${tabId} snippet must contain real relative path, got: ${text}`);
    assert.doesNotMatch(text, /\/api\/rigs\//, `${tabId} must never contain /api/rigs/`);
  }
  assert.deepEqual(labels, ['HTML <pxs-rig>', 'JavaScript', 'React']);

  // Sync with palette, action, outfit and zoom, then copy active tab.
  const emberBtn = findAllInTree(elements.get('palette-group')!, (el) => el.getAttribute('data-palette') === 'ember')[0]!;
  assert.ok(emberBtn, 'ember palette swatch button exists');
  emberBtn.dispatch('click');
  for (let i = 0; i < 20; i++) elements.get('zoom-out')!.dispatch('click');
  for (let i = 0; i < 3; i++) elements.get('zoom-in')!.dispatch('click');
  elements.get('code-tab-html')!.dispatch('click');
  assert.match(elements.get('code-snippet')!.textContent, /scale="4"/, 'zoom from 1x to 4x syncs scale=4 into HTML snippet');
  assert.match(elements.get('code-snippet')!.textContent, /palette="ember"/);

  elements.get('code-tab-react')!.dispatch('click');
  const reactText = elements.get('code-snippet')!.textContent;
  assert.match(reactText, /import \{ definePxsRig \} from 'pxs-gen\/render-canvas2d';/);
  assert.ok(reactText.includes('scale={4}'), 'React snippet syncs scale=4');

  elements.get('code-copy')!.dispatch('click');
  await harness.flush();
  assert.deepEqual(harness.clipboard, [reactText], 'Copy copies the active tab snippet');

  harness.dispatchKey('Escape');
  assert.equal(drawer.hidden, true, 'Esc closes Get Code drawer');
});

test('studio Get Code labels builtin demo rigs without claiming a workspace-relative file', async () => {
  const harness = await runStudio({
    hostContext: { displayMode: 'inline', locale: 'en-US' },
    builtinRigs: [{ id: 'side_chibi_64_mvp', label: 'Side Chibi 64', default: true }],
  });
  harness.elements.get('code-toggle')!.dispatch('click');
  await harness.flush();
  assert.equal(harness.elements.get('code-path')!.textContent, 'builtin:side_chibi_64_mvp');
  assert.equal(harness.elements.get('code-rel-note')!.textContent, 'Built-in demo (not a workspace file)');
  assert.doesNotMatch(harness.elements.get('code-snippet')!.textContent, /\.\/side_chibi_64_mvp\.pxsrig/);

  harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { locale: 'zh-CN' } });
  await harness.flush();
  assert.equal(harness.elements.get('code-rel-note')!.textContent, '内置示例（非工作区文件）');
});

test('preview-card size-changed height matches document client height when card rect is shorter (355 vs 356)', async () => {
  const harness = await runPreview({ hostContext: { displayMode: 'inline' } });
  harness.context.document.documentElement.clientHeight = 356;
  harness.context.document.documentElement.scrollHeight = 356;
  harness.elements.get('backdrop-cycle')!.dispatch('click');
  harness.flushRaf();
  await harness.flush();
  const sizeMessages = harness.posted.filter((entry) => entry.message?.method === 'ui/notifications/size-changed');
  assert.ok(sizeMessages.length > 0);
  const lastSize = asRecord(sizeMessages[sizeMessages.length - 1]!.message.params);
  assert.equal(lastSize.height, 356, 'reported size-changed height equals document clientHeight 356, not card 355/240');
});

test('studio ⓘ Details popover reveals technical specs on 1 click and closes via Esc or scrim', async () => {
  const harness = await runStudio({ hostCapabilities: { message: {} }, hostContext: { displayMode: 'aux_pane' } });
  const { elements } = harness;
  const popover = elements.get('details-popover')!;
  assert.equal(popover.hidden, true, 'Details collapsed by default');
  assert.equal(elements.get('details-toggle')!.getAttribute('aria-expanded'), 'false');

  elements.get('details-toggle')!.dispatch('click');
  assert.equal(popover.hidden, false, '1 click opens Details');
  const specItems = findAllInTree(elements.get('details-specs')!, (el) => el.className === 'spec-item');
  assert.ok(specItems.length >= 6);
  const allText = findAllInTree(popover, (el) => el.textContent.length > 0).map((el) => el.textContent).join('\n');
  assert.match(allText, /side_chibi_64_mvp/);
  assert.match(allText, /pxs-rig-character\/1/);
  assert.match(allText, /Space/);
  assert.doesNotMatch(allText, /\/api\/rigs\//);
  for (const item of specItems) {
    const val = findAllInTree(item, (el) => el.className === 'spec-val')[0]!;
    assert.equal(val.getAttribute('translate'), 'no', 'technical values are translate="no"');
  }

  harness.dispatchKey('Escape');
  assert.equal(popover.hidden, true, 'Esc closes Details');
  elements.get('details-toggle')!.dispatch('click');
  assert.equal(popover.hidden, false);
  elements.get('overlay-scrim')!.dispatch('click');
  assert.equal(popover.hidden, true, 'scrim click closes Details');
});

test('studio Refine composer in aux_pane sends ui/message array payload only after user text submit', async () => {
  const harness = await runStudio({ hostCapabilities: { message: { text: {} } }, hostContext: { displayMode: 'aux_pane' } });
  const { elements } = harness;
  const composer = elements.get('refine-composer')!;
  assert.equal(composer.hidden, true, 'composer collapsed initially');

  elements.get('refine-toggle')!.dispatch('click');
  assert.equal(composer.hidden, false);
  assert.equal(elements.get('refine-toggle')!.getAttribute('aria-expanded'), 'true');
  assert.equal(requestParams(harness, 'ui/message').length, 0, 'opening composer sends nothing');
  assert.deepEqual(['silhouette', 'motion', 'colors', 'outfit'].map((id) => elements.get('refine-tag-' + id)!.textContent), ['Silhouette', 'Motion', 'Colors', 'Outfit']);

  elements.get('refine-tag-silhouette')!.dispatch('click');
  elements.get('refine-tag-outfit')!.dispatch('click');
  assert.equal(elements.get('refine-tag-outfit')!.getAttribute('aria-pressed'), 'true');
  await harness.flush();
  assert.equal(requestParams(harness, 'ui/message').length, 0, 'tag selection alone never sends');

  elements.get('refine-input')!.value = '   ';
  elements.get('refine-send')!.dispatch('click');
  await harness.flush();
  assert.equal(requestParams(harness, 'ui/message').length, 0, 'blank text sends nothing');
  assert.equal(elements.get('refine-input')!.getAttribute('aria-invalid'), 'true');
  assert.equal(composer.hidden, false);

  const input = elements.get('refine-input')!;
  input.value = 'Use warmer brass trim';
  input.dispatch('input');
  assert.equal(elements.get('refine-input')!.getAttribute('aria-invalid'), 'false');
  elements.get('refine-send')!.dispatch('click');
  await harness.flush();
  const messages = requestParams(harness, 'ui/message');
  assert.equal(messages.length, 1, 'exactly one message sent on submit');
  assert.deepEqual(Object.keys(messages[0]!).sort(), ['content', 'role']);
  assert.equal(messages[0]!.role, 'user');
  assert.ok(Array.isArray(messages[0]!.content));
  const content = messages[0]!.content as unknown[];
  assert.equal(content.length, 1);
  const block = asRecord(content[0]);
  assert.deepEqual(Object.keys(block).sort(), ['text', 'type']);
  assert.equal(block.type, 'text');
  assert.ok(String(block.text).includes('Use warmer brass trim'));
  assert.ok(String(block.text).includes('[Outfit]'));
  assert.equal(composer.hidden, true, 'composer collapses after successful send');
  assert.equal(input.value, '');

  elements.get('refine-toggle')!.dispatch('click');
  elements.get('refine-tag-colors')!.dispatch('click');
  input.value = 'Cooler shadows';
  input.dispatch('input');
  input.dispatch('keydown', { key: 'Enter', preventDefault() {} });
  await harness.flush();
  const afterEnter = requestParams(harness, 'ui/message');
  assert.equal(afterEnter.length, 2, 'Enter submits composer');
  assert.ok(String(asRecord((afterEnter[1]!.content as unknown[])[0]).text).includes('[Colors] Cooler shadows'));
});

test('studio Refine composer surfaces host failure text and keeps input on rejected send', async () => {
  const harness = await runStudio({
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane' },
    onRequest(method) {
      if (method === 'ui/message') return { error: { code: -32603, message: 'studio host rejected message' } };
      return undefined;
    },
  });
  const { elements } = harness;
  elements.get('refine-toggle')!.dispatch('click');
  const input = elements.get('refine-input')!;
  input.value = 'Sharper silhouette';
  input.dispatch('input');
  elements.get('refine-send')!.dispatch('click');
  await harness.flush();
  assert.match(elements.get('feedback-status')!.textContent, /studio host rejected message/);
  assert.equal(elements.get('refine-composer')!.hidden, false, 'failed composer stays open for retry');
  assert.equal(input.value, 'Sharper silhouette');
  assert.equal(elements.get('refine-send')!.disabled, false);
});

test('studio switches zh-CN/en-US from hostContext.locale, navigator and host-context-changed', async () => {
  const zh = await runStudio({
    hostCapabilities: { message: {} },
    hostContext: { displayMode: 'aux_pane', locale: 'zh-CN', theme: 'dark' },
  });
  const ze = zh.elements;
  assert.equal(ze.get('use-in-project')!.textContent, '集成到项目');
  assert.equal(ze.get('refine-toggle')!.textContent, '微调…');
  assert.equal(ze.get('code-toggle')!.textContent, '获取代码');
  assert.match(ze.get('details-toggle')!.textContent, /详情/);
  assert.equal(ze.get('refine-tag-silhouette')!.textContent, '轮廓');
  assert.equal(ze.get('refine-tag-motion')!.textContent, '动作');
  assert.equal(ze.get('refine-tag-colors')!.textContent, '配色');
  assert.equal(ze.get('refine-tag-outfit')!.textContent, '装扮');
  assert.equal(ze.get('weapon-label')!.textContent, '武器');
  assert.equal(ze.get('vfx-label')!.textContent, '特效');
  assert.equal(ze.get('appearance-title')!.textContent, '外观');
  const zhDoc = zh.context.document as { documentElement: StubElement };
  assert.equal(zhDoc.documentElement.lang, 'zh-CN');

  zh.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { locale: 'en-US', theme: 'light' } });
  await zh.flush();
  assert.equal(ze.get('use-in-project')!.textContent, 'Use in Project');
  assert.equal(ze.get('refine-toggle')!.textContent, 'Refine…');
  assert.equal(ze.get('code-toggle')!.textContent, 'Get Code');
  assert.equal(ze.get('refine-tag-silhouette')!.textContent, 'Silhouette');
  assert.equal(ze.get('stage')!.dataset.backdrop, 'paper', 'unpinned stage follows light theme default paper');
  const enDoc = zh.context.document as { documentElement: StubElement };
  assert.equal(enDoc.documentElement.lang, 'en-US');

  const navZh = await runStudio({
    hostCapabilities: { message: {} },
    hostContext: { displayMode: 'aux_pane' },
    navigatorLanguages: ['zh-Hant', 'en-US'],
    navigatorLanguage: 'en-US',
  });
  assert.equal(navZh.elements.get('use-in-project')!.textContent, '集成到项目', 'navigator.languages[0] zh* resolves to zh-CN');
  const navEn = await runStudio({
    hostCapabilities: { message: {} },
    hostContext: { displayMode: 'aux_pane' },
    navigatorLanguage: 'fr-FR',
  });
  assert.equal(navEn.elements.get('use-in-project')!.textContent, 'Use in Project');
});

test('studio stage materials switch via corner dots and B with shoe-sole baseline and pinning', async () => {
  const dark = await runStudio({ hostCapabilities: { message: {} }, hostContext: { displayMode: 'aux_pane', theme: 'dark' } });
  assert.equal(dark.elements.get('stage')!.dataset.backdrop, 'darkroom');
  assert.ok(String(dark.elements.get('stage')!.style['--pxs-ground-top']).endsWith('%'), 'shoe-sole baseline CSS var written');
  assert.equal(dark.elements.get('backdrop-darkroom')!.getAttribute('aria-pressed'), 'true');

  dark.elements.get('backdrop-alpha')!.dispatch('click');
  assert.equal(dark.elements.get('stage')!.dataset.backdrop, 'alpha');
  assert.equal(dark.elements.get('backdrop-alpha')!.getAttribute('aria-pressed'), 'true');
  dark.dispatchKey('B');
  assert.equal(dark.elements.get('stage')!.dataset.backdrop, 'darkroom', 'B cycles alpha -> darkroom');
  dark.dispatchKey('b');
  assert.equal(dark.elements.get('stage')!.dataset.backdrop, 'paper');

  // Manual choice pinned across theme changes.
  dark.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { theme: 'light' } });
  await dark.flush();
  assert.equal(dark.elements.get('stage')!.dataset.backdrop, 'paper');
  dark.dispatchKey('b');
  assert.equal(dark.elements.get('stage')!.dataset.backdrop, 'alpha');
  dark.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { theme: 'dark' } });
  await dark.flush();
  assert.equal(dark.elements.get('stage')!.dataset.backdrop, 'alpha', 'pinned alpha survives switch back to dark');

  const light = await runStudio({ hostCapabilities: { message: {} }, hostContext: { displayMode: 'global', theme: 'light' } });
  assert.equal(light.elements.get('stage')!.dataset.backdrop, 'paper', 'Light default is warm paper');
  light.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { theme: 'dark' } });
  await light.flush();
  assert.equal(light.elements.get('stage')!.dataset.backdrop, 'darkroom', 'unpinned light follows theme back to darkroom');
});

test('studio keyboard shortcuts Space/Arrows/F/B/Esc work and ignore text field focus', async () => {
  const harness = await runStudio({ hostCapabilities: { message: { text: {} } }, hostContext: { displayMode: 'aux_pane' } });
  const { elements } = harness;
  assert.equal(elements.get('play')!.textContent, 'Pause');
  harness.dispatchKey(' ');
  assert.equal(elements.get('play')!.textContent, 'Play');
  harness.dispatchKey('Spacebar');
  assert.equal(elements.get('play')!.textContent, 'Pause');

  harness.dispatchKey('ArrowRight');
  assert.equal(elements.get('play')!.textContent, 'Play');
  assert.equal(elements.get('frame-label')!.textContent, 'Frame 2 / 4');
  harness.dispatchKey('ArrowLeft');
  assert.equal(elements.get('frame-label')!.textContent, 'Frame 1 / 4');

  harness.dispatchKey('f');
  assert.equal(elements.get('flip')!.getAttribute('aria-pressed'), 'true');
  harness.dispatchKey('F');
  assert.equal(elements.get('flip')!.getAttribute('aria-pressed'), 'false');

  elements.get('refine-toggle')!.dispatch('click');
  assert.equal(elements.get('refine-composer')!.hidden, false);
  harness.dispatchKey(' ', { target: elements.get('refine-input')! });
  assert.equal(elements.get('play')!.textContent, 'Play', 'Space in text field does not toggle playback');
  harness.dispatchKey('Escape', { target: elements.get('refine-input')! });
  assert.equal(elements.get('refine-composer')!.hidden, true, 'Esc in text field still closes Refine composer');
});

// --- Task 4: File viewer (.pxsrig quick-look) Pixel Atelier contract ---

function specValue(harness: Harness, key: string): string {
  if (harness.elements.get('details-popover')!.hidden) harness.elements.get('details-toggle')!.dispatch('click');
  const items = findAllInTree(harness.elements.get('details-specs')!, (el) => el.dataset.spec === key);
  if (!items.length) return '';
  const val = findAllInTree(items[0]!, (el) => el.className === 'spec-val')[0];
  return val ? val.textContent : '';
}

test('file-viewer.html ships Pixel Atelier quick-look without legacy noise, purple hex, or external URLs', async () => {
  const views = await loadViews();
  const html = views.fileViewer;
  const bytes = Buffer.byteLength(html, 'utf8');
  assert.ok(bytes < 250 * 1024, 'file-viewer built resource stays below 250 KB');
  assert.doesNotMatch(html, /https?:\/\//i, 'zero external URLs');
  assert.doesNotMatch(html, /#6d28d9|#a78bfa/i, 'zero purple hex');
  assert.doesNotMatch(html, /transition\s*:\s*all\b/i, 'zero transition: all');
  assert.doesNotMatch(html, /Live preview|Chat feedback is unavailable in this view\.|unavailable in this view|id=["']metadata["']|#metadata/i);
  assert.doesNotMatch(html, /<pre\b/i, 'no <pre> blocks in file viewer');
  const withoutScripts = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  assert.doesNotMatch(withoutScripts, /\bLUT\b/, 'no LUT label in markup or CSS');
  const viewScript = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].pop()![1]!;
  assert.doesNotMatch(viewScript, /\/api\/rigs\//, 'view script never constructs server API rig paths');
  assert.match(html, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(html, /:focus-visible/);

  const harness = await runFileViewer({
    hostContext: { theme: 'dark', 'com.google.antigravity/resources': { write: true } },
  });
  const viewer = harness.elements.get('viewer')!;
  assert.equal(findAllInTree(viewer, (el) => el.tagName === 'PRE').length, 0, '0 <pre> in live DOM');
  assert.equal(harness.elements.get('metadata'), undefined);
  assert.equal(harness.elements.get('lut'), undefined);
  assert.equal(harness.elements.get('direction'), undefined);
  assert.equal(harness.elements.get('action'), undefined, 'no legacy action select');
  assert.equal(harness.elements.get('use-in-project'), undefined, 'file viewer has no chat bar');
  assert.equal(harness.elements.get('refine-toggle'), undefined);
  assert.equal(harness.elements.get('code-drawer')!.hidden, true, 'Get Code collapsed on first screen');
  assert.equal(harness.elements.get('details-popover')!.hidden, true, 'Details collapsed on first screen');
  assert.equal(visibleDisabledControls(viewer).filter((el) => el.id !== 'zoom-out' && el.id !== 'zoom-in').length, 0, '0 visible disabled capability controls on clean writable chibi');
  const visibleText = findAllInTree(viewer, (el) => isElementShown(el) && el.children.length === 0 && el.textContent.trim().length > 0)
    .map((el) => el.textContent).join('\n');
  assert.doesNotMatch(visibleText, /\bLUT\b|Live preview|unavailable in this view|schemaVersion|\/api\/rigs\//);
  assert.equal(requestParams(harness, 'ui/message').length, 0, 'file viewer never sends chat messages');
});

test('file-viewer Get Code emits ./file.name across HTML/JS/React synced with action, direction, palette, outfit, and scale', async () => {
  const file = { name: 'shiba.pxsrig', resourceUri: 'antigravity-file://uuid/shiba.pxsrig' };
  const harness = await runFileViewer({
    rig: loadRig(SHIBA_RIG_PATH),
    hostContext: { displayMode: 'inline' },
    file,
  });
  const { elements } = harness;
  const drawer = elements.get('code-drawer')!;
  assert.equal(drawer.hidden, true);
  elements.get('code-toggle')!.dispatch('click');
  assert.equal(drawer.hidden, false);
  assert.equal(elements.get('code-path')!.textContent, './shiba.pxsrig');

  const labels: string[] = [];
  const tabTexts: Record<string, string> = {};
  for (const [tabId, id] of [['html', 'code-tab-html'], ['js', 'code-tab-js'], ['react', 'code-tab-react']] as const) {
    elements.get(id)!.dispatch('click');
    assert.equal(elements.get(id)!.getAttribute('aria-selected'), 'true');
    labels.push(elements.get(id)!.textContent);
    tabTexts[tabId] = elements.get('code-snippet')!.textContent;
    assert.ok(tabTexts[tabId]!.includes('./shiba.pxsrig'), `${tabId} uses ./<file.name>`);
    assert.doesNotMatch(tabTexts[tabId]!, /\/api\/rigs\//);
  }
  assert.deepEqual(labels, ['HTML <pxs-rig>', 'JavaScript', 'React']);

  const east = findAllInTree(elements.get('compass')!, (el) => el.getAttribute('data-dir') === 'E')[0]!;
  east.dispatch('click');
  findInTreeById(elements.get('viewer')!, 'palette-btn-ember').dispatch('click');
  for (let i = 0; i < 10; i++) elements.get('zoom-out')!.dispatch('click');
  elements.get('zoom-in')!.dispatch('click');
  elements.get('zoom-in')!.dispatch('click');
  await harness.flush();

  elements.get('outfit')!.value = 'base';
  elements.get('outfit')!.dispatch('change');
  await harness.flush();
  assert.match(elements.get('code-snippet')!.textContent, /outfit="none"/, 'code tracks base outfit selection');
  elements.get('outfit')!.value = 'adventure_bandana';
  elements.get('outfit')!.dispatch('change');
  await harness.flush();

  elements.get('code-tab-html')!.dispatch('click');
  const html = elements.get('code-snippet')!.textContent;
  assert.match(html, /src="\.\/shiba\.pxsrig"/);
  assert.match(html, /direction="E"/);
  assert.match(html, /palette="ember"/);
  assert.match(html, /outfit="adventure_bandana"/);
  assert.match(html, /scale="3"/);

  elements.get('code-tab-js')!.dispatch('click');
  const js = elements.get('code-snippet')!.textContent;
  assert.ok(js.includes('./shiba.pxsrig'));
  assert.ok(js.includes('direction: "E"') && js.includes('palette: "ember"') && js.includes('scale: 3'), `js syncs state: ${js}`);

  elements.get('code-tab-react')!.dispatch('click');
  const react = elements.get('code-snippet')!.textContent;
  assert.ok(react.includes('src="./shiba.pxsrig"') && react.includes('direction="E"') && react.includes('palette="ember"'));
  assert.ok(react.includes('scale={3}') && react.includes('outfit="adventure_bandana"'));

  elements.get('code-copy')!.dispatch('click');
  await harness.flush();
  assert.deepEqual(harness.clipboard, [react], 'copy copies the active React tab');

  // Path-shaped file names reduce to a clean ./<basename> without leaking server routes.
  const nested = await runFileViewer({ file: { name: 'nested/hero.pxsrig', resourceUri: 'antigravity-file://uuid/nested.pxsrig' } });
  assert.equal(nested.elements.get('code-path')!.textContent, './hero.pxsrig');

  harness.dispatchKey('Escape');
  assert.equal(drawer.hidden, true);
});

test('file-viewer Reload File surfaces real validation failure text and keeps conflict banner until recovery', async () => {
  const file = { name: 'hero.pxsrig', resourceUri: 'antigravity-file://uuid/hero.pxsrig' };
  let mode: 'initial' | 'external' | 'bad-schema' = 'initial';
  const harness = await runFileViewer({
    hostContext: { 'com.google.antigravity/resources': { write: true } },
    file,
    onRequest(method, params) {
      if (method === 'resources/read') {
        const base = loadRig(SIDE_CHIBI_RIG_PATH);
        delete base.defaultOutfit;
        const payload = mode === 'bad-schema'
          ? { ...base, schemaVersion: 'corrupted/9' }
          : mode === 'external'
            ? { ...base, id: 'disk_version_2' }
            : base;
        return { result: { contents: [{ uri: params.uri, mimeType: 'application/octet-stream', blob: base64OfText(JSON.stringify(payload)) }] } };
      }
      return undefined;
    },
  });
  mode = 'external';
  harness.elements.get('outfit')!.value = 'adventurer_tunic';
  harness.elements.get('outfit')!.dispatch('change');
  await harness.flush();
  harness.elements.get('save-outfit')!.dispatch('click');
  await harness.flush();
  assert.equal(harness.elements.get('conflict-banner')!.hidden, false);

  mode = 'bad-schema';
  harness.elements.get('reload-file')!.dispatch('click');
  await harness.flush();
  assert.equal(harness.elements.get('conflict-banner')!.hidden, false, 'failed reload keeps conflict banner open');
  assert.match(harness.elements.get('conflict-detail')!.textContent, /schemaVersion must be pxs-rig-character\/1/);
  assert.equal(harness.elements.get('reload-file')!.disabled, false, 'reload button re-enabled for retry');

  mode = 'external';
  harness.elements.get('reload-file')!.dispatch('click');
  await harness.flush();
  assert.equal(harness.elements.get('conflict-banner')!.hidden, true);
  assert.equal(specValue(harness, 'id'), 'disk_version_2');
  assert.equal(requestParams(harness, 'com.google.antigravity/resources/write').length, 0);
});

test('file-viewer capability gating covers chibi, shiba compass, and pilot helm-over-gear', async () => {
  const chibi = await runFileViewer({
    hostContext: { theme: 'dark', 'com.google.antigravity/resources': { write: true } },
  });
  const ce = chibi.elements;
  assert.equal(ce.get('direction-group')!.hidden, true);
  assert.equal(ce.get('compass')!.children.length, 0);
  assert.equal(ce.get('headgear-group')!.hidden, true);
  assert.equal(ce.get('weapon-group')!.hidden, false);
  assert.equal(ce.get('vfx-toggle')!.hidden, false);
  assert.equal(ce.get('outfit-group')!.hidden, false);
  assert.equal(ce.get('action-toggle')!.hidden, false);
  assert.equal(ce.get('action-static')!.hidden, true);
  ce.get('action-toggle')!.dispatch('click');
  assert.deepEqual(
    findAllInTree(ce.get('action-menu')!, (el) => el.className === 'menu-group-label').map((g) => g.textContent),
    ['Locomotion', 'Combat', 'Defense', 'Reaction'],
  );
  assert.equal(findAllInTree(ce.get('action-menu')!, (el) => typeof el.dataset.action === 'string').length, 14);
  const paletteBtns = ce.get('palette-group')!.children.filter((el) => el.tagName === 'BUTTON');
  assert.equal(paletteBtns.length, 4);
  for (const pbtn of paletteBtns) {
    const dots = findAllInTree(pbtn, (el) => el.tagName === 'I');
    assert.equal(dots.length, 3);
    for (const dot of dots) assert.match(String(dot.style.background), /^rgb\(\d+, \d+, \d+\)$/);
  }
  assert.equal(visibleDisabledControls(ce.get('viewer')!).filter((el) => el.id !== 'zoom-out' && el.id !== 'zoom-in').length, 0, 'chibi has 0 visible disabled capability controls');
  assert.match(chibi.elements.get('stage')!.style['--pxs-ground-top'], /%$/);

  const shiba = await runFileViewer({ rig: loadRig(SHIBA_RIG_PATH), hostContext: { theme: 'dark' } });
  const se = shiba.elements;
  assert.equal(se.get('action-toggle')!.hidden, true);
  assert.equal(se.get('action-static')!.hidden, false);
  assert.equal(se.get('action-static')!.textContent, 'Walk');
  assert.equal(se.get('direction-group')!.hidden, false);
  const shibaCells = findAllInTree(se.get('compass')!, (el) => el.tagName === 'BUTTON');
  assert.equal(shibaCells.length, 8);
  assert.equal(shibaCells.filter((c) => !c.disabled).length, 8);
  assert.equal(shibaCells.filter((c) => c.disabled).length, 0);
  assert.equal(se.get('vfx-toggle')!.hidden, true);
  assert.equal(se.get('weapon-group')!.hidden, false);
  assert.equal(se.get('headgear-group')!.hidden, false);
  shibaCells.find((c) => c.getAttribute('data-dir') === 'E')!.dispatch('click');
  await shiba.flush();
  assert.match(shiba.elements.get('code-snippet')!.textContent, /direction="E"/);
  const shibaWest = shibaCells.find((c) => c.getAttribute('data-dir') === 'W')!;
  assert.equal(shibaWest.getAttribute('data-mirrored-from'), 'E');
  shibaWest.dispatch('click');
  await shiba.flush();
  assert.match(shiba.elements.get('code-snippet')!.textContent, /direction="W"/);

  const pilot = await runFileViewer({ rig: loadRig(PILOT_RIG_PATH), hostContext: { theme: 'dark', 'com.google.antigravity/resources': { write: true } } });
  const pe = pilot.elements;
  assert.equal(pe.get('weapon-group')!.hidden, true);
  assert.equal(pe.get('vfx-toggle')!.hidden, true);
  const pilotCells = findAllInTree(pe.get('compass')!, (el) => el.tagName === 'BUTTON');
  assert.equal(pilotCells.filter((c) => !c.disabled).length, 4);
  assert.equal(pilotCells.filter((c) => c.disabled).length, 4);
  const disabledCell = pilotCells.find((c) => c.disabled)!;
  const beforeDisabled = pilot.elements.get('code-snippet')!.textContent;
  disabledCell.dispatch('click');
  await pilot.flush();
  assert.equal(pilot.elements.get('code-snippet')!.textContent, beforeDisabled, 'disabled compass cells do not switch direction');
  assert.equal(pe.get('headgear-select')!.disabled, false);
  assert.equal(pe.get('save-outfit')!.hidden, true, 'pilot default outfit starts clean');

  pe.get('outfit')!.value = 'paladin_helm_armor';
  pe.get('outfit')!.dispatch('change');
  await pilot.flush();
  assert.equal(pe.get('headgear-select')!.disabled, true);
  assert.equal(pe.get('headgear-select')!.value, '');
  assert.equal(pe.get('headgear-reason')!.hidden, false);
  assert.match(pe.get('headgear-reason')!.textContent, /full-head outfit covers/i);
  assert.equal(pe.get('save-outfit')!.hidden, false, 'different outfit activates writable save');

  pe.get('outfit')!.value = 'paladin_armor';
  pe.get('outfit')!.dispatch('change');
  await pilot.flush();
  assert.equal(pe.get('headgear-select')!.disabled, false);
  assert.equal(pe.get('headgear-reason')!.hidden, true);
  assert.equal(pe.get('save-outfit')!.hidden, true, 'returning to defaultOutfit clears save');
});

test('file-viewer switches zh-CN/en-US from hostContext, navigator, and host-context-changed preserving write state', async () => {
  let diskVersion = 0;
  const zh = await runFileViewer({
    hostContext: { locale: 'zh-CN', theme: 'dark', 'com.google.antigravity/resources': { write: true } },
    onRequest(method, params) {
      if (method === 'resources/read') {
        diskVersion++;
        const rig = loadRig(SIDE_CHIBI_RIG_PATH);
        delete rig.defaultOutfit;
        const text = diskVersion === 1 ? JSON.stringify(rig) : JSON.stringify({ ...rig, id: 'external_zh' });
        return { result: { contents: [{ uri: params.uri, mimeType: 'application/octet-stream', blob: base64OfText(text) }] } };
      }
      return undefined;
    },
  });
  const ze = zh.elements;
  ze.get('outfit')!.value = 'adventurer_tunic';
  ze.get('outfit')!.dispatch('change');
  await zh.flush();
  assert.equal(ze.get('save-outfit')!.textContent, '设为默认装扮');
  assert.equal(ze.get('dirty-label')!.textContent, '默认装扮尚未保存');
  assert.equal(ze.get('code-toggle')!.textContent, '获取代码');
  assert.match(ze.get('details-toggle')!.textContent, /详情/);
  assert.equal(ze.get('weapon-label')!.textContent, '武器');
  assert.equal(ze.get('vfx-label')!.textContent, '特效');
  const zhDocument = zh.context.document as { documentElement: StubElement };
  assert.equal(zhDocument.documentElement.lang, 'zh-CN');

  // Partial locale-only context update must keep write capability and dirty save active.
  zh.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { locale: 'en-US' } });
  await zh.flush();
  assert.equal(ze.get('save-outfit')!.textContent, 'Save as Default Outfit');
  assert.equal(ze.get('code-toggle')!.textContent, 'Get Code');
  assert.equal(ze.get('save-outfit')!.hidden, false);
  assert.equal(ze.get('save-outfit')!.disabled, false);

  zh.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { locale: 'zh-CN' } });
  await zh.flush();
  ze.get('save-outfit')!.dispatch('click');
  await zh.flush();
  assert.equal(ze.get('conflict-banner')!.hidden, false);
  assert.equal(ze.get('conflict-title')!.textContent, '文件在打开后已被磁盘上的其他修改更新。');
  assert.equal(ze.get('reload-file')!.textContent, '重新加载');
  ze.get('reload-file')!.dispatch('click');
  await zh.flush();
  assert.equal(ze.get('conflict-banner')!.hidden, true);
  assert.equal(ze.get('toast')!.textContent, '已重新加载最新文件');
  assert.equal(ze.get('dirty-label')!.textContent, '基础素体不可设为默认装扮');

  const navZh = await runFileViewer({ hostContext: {}, navigatorLanguages: ['zh-Hant', 'en-US'], navigatorLanguage: 'en-US' });
  assert.equal(navZh.elements.get('code-toggle')!.textContent, '获取代码');
  const navLang = await runFileViewer({ hostContext: {}, navigatorLanguage: 'zh-CN' });
  assert.match(navLang.elements.get('details-toggle')!.textContent, /详情/);
  const navFr = await runFileViewer({ hostContext: {}, navigatorLanguage: 'fr-FR' });
  assert.equal(navFr.elements.get('code-toggle')!.textContent, 'Get Code');
});

test('file-viewer stage materials switch via corner dots and B with shoe-sole baseline and pinning', async () => {
  const dark = await runFileViewer({ hostContext: { theme: 'dark' } });
  assert.equal(dark.elements.get('stage')!.dataset.backdrop, 'darkroom');
  assert.match(dark.elements.get('stage')!.style['--pxs-ground-top'], /%$/);
  const rigWrap = dark.elements.get('canvas')!.parentNode!;
  assert.equal(rigWrap.id, 'stage-rig-wrap');
  assert.equal(rigWrap.children.length, 2, 'canvas and ground line are grouped inside centered rig wrapper');
  assert.equal(dark.elements.get('backdrop-darkroom')!.getAttribute('aria-pressed'), 'true');

  dark.elements.get('backdrop-paper')!.dispatch('click');
  assert.equal(dark.elements.get('stage')!.dataset.backdrop, 'paper');
  dark.elements.get('backdrop-alpha')!.dispatch('click');
  assert.equal(dark.elements.get('stage')!.dataset.backdrop, 'alpha');
  dark.dispatchKey('B');
  assert.equal(dark.elements.get('stage')!.dataset.backdrop, 'darkroom');
  dark.dispatchKey('b');
  assert.equal(dark.elements.get('stage')!.dataset.backdrop, 'paper');

  dark.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { theme: 'light' } });
  await dark.flush();
  assert.equal(dark.elements.get('stage')!.dataset.backdrop, 'paper', 'manual choice pinned across theme changes');

  const light = await runFileViewer({ hostContext: { theme: 'light' } });
  assert.equal(light.elements.get('stage')!.dataset.backdrop, 'paper');
  light.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { theme: 'dark' } });
  await light.flush();
  assert.equal(light.elements.get('stage')!.dataset.backdrop, 'darkroom', 'unpinned material follows theme');
});

test('file-viewer keyboard shortcuts Space/Arrows/F/B/Esc work and modal layers close cleanly', async () => {
  const harness = await runFileViewer({ hostContext: { displayMode: 'inline' } });
  const { elements } = harness;
  assert.equal(elements.get('play')!.textContent, 'Pause');
  harness.dispatchKey(' ');
  assert.equal(elements.get('play')!.textContent, 'Play');
  harness.dispatchKey('Spacebar');
  assert.equal(elements.get('play')!.textContent, 'Pause');

  harness.dispatchKey('ArrowRight');
  assert.equal(elements.get('play')!.textContent, 'Play');
  assert.equal(elements.get('frame-label')!.textContent, 'Frame 2 / 4');
  harness.dispatchKey('ArrowLeft');
  assert.equal(elements.get('frame-label')!.textContent, 'Frame 1 / 4');

  harness.dispatchKey('f');
  assert.equal(elements.get('flip')!.getAttribute('aria-pressed'), 'true');
  harness.dispatchKey('F');
  assert.equal(elements.get('flip')!.getAttribute('aria-pressed'), 'false');

  harness.dispatchKey('b');
  assert.equal(elements.get('stage')!.dataset.backdrop, 'paper');

  // Space focused on the outfit select is ignored as a text/form control target.
  harness.dispatchKey(' ', { target: elements.get('outfit')! });
  assert.equal(elements.get('play')!.textContent, 'Play');

  elements.get('details-toggle')!.dispatch('click');
  assert.equal(elements.get('details-popover')!.hidden, false);
  elements.get('details-close')!.dispatch('click');
  assert.equal(elements.get('details-popover')!.hidden, true);

  elements.get('code-toggle')!.dispatch('click');
  assert.equal(elements.get('code-drawer')!.hidden, false);
  elements.get('overlay-scrim')!.dispatch('click');
  assert.equal(elements.get('code-drawer')!.hidden, true, 'scrim click closes Get Code');
  assert.equal(requestParams(harness, 'ui/message').length, 0);
});

test('T6 top bars show friendly labels with raw rig id confined to Details and circular backdrop dots locked', () => {
  assert.equal(
    rigDisplayTitle({ source: { id: 'side_chibi_64_mvp', label: 'Side Chibi 64' }, rigId: 'side_chibi_64_mvp' }),
    'Side Chibi 64',
  );
  assert.equal(
    rigDisplayTitle({ source: { id: 'quad_pet_64_shiba' }, rigId: 'quad_pet_64_shiba' }),
    'Quad Pet 64 Shiba',
  );
  assert.equal(
    rigDisplayTitle({ source: { kind: 'path', path: 'public/rigs/my_hero.pxsrig' }, rigId: 'heroic_128_pilot' }),
    'My Hero',
  );
  assert.match(SHARED_TOKENS_CSS, /\.pxs-backdrop-btn \{[^}]*flex: 0 0 22px;[^}]*padding: 0;[^}]*aspect-ratio: 1;[^}]*border-radius: 50%/);
  assert.match(SHARED_TOKENS_CSS, /\.pxs-backdrop-btn \.bd-swatch \{[^}]*flex: 0 0 14px;[^}]*aspect-ratio: 1/);
  assert.match(SHARED_TOKENS_CSS, /\.pxs-stage-rig-wrap \{[^}]*position: relative/);
});

test('T6 inline and workspace top-bar titles are friendly while studio Details keeps raw id translate=no', async () => {
  const labeledInline = await runPreview({
    source: { kind: 'builtin', id: 'side_chibi_64_mvp', label: 'Side Chibi 64' },
  });
  assert.equal(labeledInline.elements.get('rig-title')!.textContent, 'Side Chibi 64');

  const fallbackInline = await runPreview();
  const inlineTitle = fallbackInline.elements.get('rig-title')!.textContent;
  assert.notEqual(inlineTitle, 'side_chibi_64_mvp');
  assert.ok(!inlineTitle.includes('_'), `inline title must not expose raw rig id: ${inlineTitle}`);

  const auxChibi = await runStudio({
    hostContext: { displayMode: 'aux_pane', theme: 'dark' },
    builtinRigs: [{ id: 'side_chibi_64_mvp', label: 'Side Chibi 64', default: true }],
  });
  assert.equal(auxChibi.elements.get('switcher-label')!.textContent, 'Side Chibi 64');
  assert.equal(specValue(auxChibi, 'id'), 'side_chibi_64_mvp');
  const auxIdSpec = findAllInTree(auxChibi.elements.get('details-specs')!, (el) => el.dataset.spec === 'id');
  const auxIdVal = findAllInTree(auxIdSpec[0]!, (el) => el.className === 'spec-val')[0]!;
  assert.equal(auxIdVal.getAttribute('translate'), 'no');

  const workspaceNoLabel = await runStudio({
    hostContext: { displayMode: 'aux_pane', theme: 'dark' },
    workspaceRigs: [{ id: 'public/rigs/city_ranger.pxsrig', path: 'public/rigs/city_ranger.pxsrig' }],
  });
  const wsTitle = workspaceNoLabel.elements.get('switcher-label')!.textContent;
  assert.ok(!wsTitle.includes('/') && !wsTitle.endsWith('.pxsrig'), `workspace title must be friendly: ${wsTitle}`);
});

test('T7 workspace <dir>/rig.json library rows show distinct friendly labels with identifying tooltips', async () => {
  assert.equal(
    rigDisplayTitle({ entryPath: 'packages/pipeline/rigs/side_chibi_64_mvp/rig.json', rigId: 'side_chibi_64_mvp' }),
    'Side Chibi 64 Mvp',
  );
  assert.equal(
    rigDisplayTitle({ entryLabel: 'Custom Shiba', entryPath: 'packages/pipeline/rigs/quad_pet_64_shiba/rig.json', rigId: 'quad_pet_64_shiba' }),
    'Custom Shiba',
  );

  const rigRoot = join(REPO_ROOT, 'packages', 'pipeline', 'rigs');
  const names = readdirSync(rigRoot, { withFileTypes: true }).filter((entry) => entry.isDirectory() && !entry.name.startsWith('.')).map((entry) => entry.name).sort();
  assert.equal(names.length, 9);
  const workspaceRigs = names.map((name) => ({ id: name, path: `packages/pipeline/rigs/${name}/rig.json` }));
  const harness = await runStudio({
    hostContext: { displayMode: 'aux_pane', theme: 'dark' },
    builtinRigs: [{ id: 'side_chibi_64_mvp', label: 'Side Chibi 64', default: true }],
    workspaceRigs,
    onRequest(method, params) {
      if (method === 'tools/call' && params.name === 'pxs_read_rig') {
        const args = asRecord(params.arguments);
        if (typeof args.path === 'string') {
          return {
            result: {
              content: [{ type: 'text', text: 'ok' }],
              structuredContent: { rig: loadRig(SIDE_CHIBI_RIG_PATH), source: { kind: 'path', id: args.path, path: args.path } },
            },
          };
        }
      }
      return undefined;
    },
  });

  harness.elements.get('rig-switcher-btn')!.dispatch('click');
  const rows = findAllInTree(harness.elements.get('rig-switcher-menu')!, (el) => el.tagName === 'BUTTON' && Boolean(el.getAttribute('data-rig-key')?.startsWith('path:')));
  assert.equal(rows.length, 9, 'workspace switcher renders 9 rig rows');
  const labels = rows.map((btn) => {
    const nameSpan = btn.children.find((child) => child.className.includes('rig-item-name'))!;
    return nameSpan.textContent;
  });
  assert.equal(new Set(labels).size, 9, `all 9 workspace labels must be distinct, got ${JSON.stringify(labels)}`);
  for (let i = 0; i < rows.length; i++) {
    const label = labels[i]!;
    assert.notEqual(label, 'rig.json');
    assert.notEqual(label, 'Rig');
    assert.ok(!label.endsWith('.json'), `label must not be a filename: ${label}`);
    assert.ok(rows[i]!.getAttribute('data-rig-key')!.endsWith(`/rig.json`) && rows[i]!.getAttribute('data-rig-key')!.includes(`/${names[i]}/`), `key identifies file: ${rows[i]!.getAttribute('data-rig-key')}`);
  }
  assert.ok(labels.includes('Side Chibi 64 Mvp'));
  assert.ok(labels.includes('Quad Pet 64 Shiba'));

  const shibaIndex = names.indexOf('quad_pet_64_shiba');
  rows[shibaIndex]!.dispatch('click');
  await harness.flush();
  assert.equal(harness.elements.get('switcher-label')!.textContent, 'Quad Pet 64 Shiba');
});

test('T7 Use in Project keeps >117-char workspace paths complete and identical to Get Code', async () => {
  const longRelPath = 'public/rigs/' + 'deep_workspace_character_variants/'.repeat(4) + 'city_ranger_outfit.pxsrig';
  assert.ok(longRelPath.length > 117, `fixture path must exceed 117 chars, got ${longRelPath.length}`);
  const expectedPath = './' + longRelPath;
  const sideRig = loadRig(SIDE_CHIBI_RIG_PATH);

  const preview = await runPreview({
    rig: sideRig,
    source: { kind: 'path', id: longRelPath, path: longRelPath, label: 'City Ranger' },
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'inline' },
  });
  assert.equal(preview.elements.get('code-path')!.textContent, expectedPath);
  preview.elements.get('use-in-project')!.dispatch('click');
  await preview.flush();
  const previewText = String(asRecord((requestParams(preview, 'ui/message')[0]!.content as unknown[])[0]).text);
  assert.ok(previewText.includes(` path=${expectedPath} `), `preview path= must be complete: ${previewText}`);
  assert.ok(previewText.includes(`src="${expectedPath}"`), `preview src= must be complete: ${previewText}`);

  const studio = await runStudio({
    rig: sideRig,
    workspaceRigs: [{ id: 'city_ranger_long', path: longRelPath }],
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane' },
    onRequest(method, params) {
      if (method === 'tools/call' && params.name === 'pxs_read_rig') {
        const args = asRecord(params.arguments);
        if (typeof args.path === 'string') {
          return {
            result: {
              content: [{ type: 'text', text: 'ok' }],
              structuredContent: { rig: sideRig, source: { kind: 'path', id: args.path, path: args.path } },
            },
          };
        }
      }
      return undefined;
    },
  });
  studio.elements.get('rig-switcher-btn')!.dispatch('click');
  const workspaceButton = findAllInTree(studio.elements.get('rig-switcher-menu')!, (el) => el.tagName === 'BUTTON' && Boolean(el.getAttribute('data-rig-key')?.startsWith('path:')))[0]!;
  workspaceButton.dispatch('click');
  await studio.flush();
  assert.equal(studio.elements.get('code-path')!.textContent, expectedPath);
  studio.elements.get('use-in-project')!.dispatch('click');
  await studio.flush();
  const studioText = String(asRecord((requestParams(studio, 'ui/message')[0]!.content as unknown[])[0]).text);
  assert.ok(studioText.includes(` path=${expectedPath} `), `studio path= must be complete: ${studioText}`);
  assert.ok(studioText.includes(`src="${expectedPath}"`), `studio src= must be complete: ${studioText}`);
});

test('T9 File Viewer Base body preview shows quiet non-save note, zero writes, and named dirty outfits still save', async () => {
  const file = { name: 'hero.pxsrig', resourceUri: 'antigravity-file://uuid/hero.pxsrig' };

  for (const [locale, expectedNote, cleanLabel] of [
    ['zh-CN', '基础素体不可设为默认装扮', '当前与默认装扮一致'],
    ['en-US', 'Base body cannot be saved as default', 'Matches saved default outfit'],
  ] as const) {
    const writable = await runFileViewer({
      hostContext: { locale, 'com.google.antigravity/resources': { write: true } },
      file,
    });
    const saveBtn = writable.elements.get('save-outfit')!;
    assert.equal(saveBtn.hidden, true, 'clean outfit hides save');
    assert.equal(writable.elements.get('dirty-label')!.textContent, cleanLabel);

    writable.elements.get('outfit')!.value = 'base';
    writable.elements.get('outfit')!.dispatch('change');
    await writable.flush();
    assert.equal(saveBtn.hidden, true, `${locale} base body save button stays hidden`);
    assert.equal(saveBtn.disabled, true, `${locale} base body save button stays disabled`);
    assert.equal(writable.elements.get('dirty-dot')!.hidden, true, `${locale} base body never shows orange dirty dot`);
    assert.equal(writable.elements.get('dirty-label')!.textContent, expectedNote, `${locale} footer shows quiet secondary note`);
    assert.equal(writable.elements.get('save-status')!.textContent, '', `${locale} no rejection prompt in save-status`);
    saveBtn.dispatch('click');
    await writable.flush();
    assert.equal(requestParams(writable, 'com.google.antigravity/resources/write').length, 0, `${locale} base body click writes nothing`);
    assert.equal(writable.elements.get('dirty-label')!.textContent, expectedNote);

    writable.deliver({
      jsonrpc: '2.0',
      method: 'ui/notifications/host-context-changed',
      params: { locale: locale === 'zh-CN' ? 'en-US' : 'zh-CN', 'com.google.antigravity/resources': { write: true } },
    });
    await writable.flush();
    assert.equal(
      writable.elements.get('dirty-label')!.textContent,
      locale === 'zh-CN' ? 'Base body cannot be saved as default' : '基础素体不可设为默认装扮',
      'base body note re-localizes on host-context-changed',
    );
    assert.equal(saveBtn.hidden, true);
    assert.equal(saveBtn.disabled, true);
    assert.equal(writable.elements.get('dirty-dot')!.hidden, true);

    writable.elements.get('outfit')!.value = 'adventurer_tunic';
    writable.elements.get('outfit')!.dispatch('change');
    await writable.flush();
    assert.equal(
      writable.elements.get('dirty-label')!.textContent,
      locale === 'zh-CN' ? 'Matches saved default outfit' : '当前与默认装扮一致',
      'returning to default named outfit shows clean label',
    );
    assert.equal(saveBtn.hidden, true);
    assert.equal(saveBtn.disabled, true);
  }

  const rigNoDefault = loadRig(SIDE_CHIBI_RIG_PATH);
  delete rigNoDefault.defaultOutfit;
  const noDefault = await runFileViewer({
    rig: rigNoDefault,
    hostContext: { locale: 'en-US', 'com.google.antigravity/resources': { write: true } },
    file,
  });
  assert.equal(noDefault.elements.get('outfit')!.value, 'base');
  assert.equal(noDefault.elements.get('dirty-dot')!.hidden, true, 'base body initial preview has no dirty dot');
  assert.equal(noDefault.elements.get('dirty-label')!.textContent, 'Base body cannot be saved as default');
  assert.equal(noDefault.elements.get('save-outfit')!.hidden, true);
  assert.equal(noDefault.elements.get('save-outfit')!.disabled, true);

  noDefault.elements.get('outfit')!.value = 'adventurer_tunic';
  noDefault.elements.get('outfit')!.dispatch('change');
  await noDefault.flush();
  assert.equal(noDefault.elements.get('dirty-dot')!.hidden, false, 'different named outfit lights dirty dot');
  assert.equal(noDefault.elements.get('dirty-label')!.textContent, 'Unsaved default outfit change');
  assert.equal(noDefault.elements.get('save-status')!.textContent, '');
  assert.equal(noDefault.elements.get('save-outfit')!.hidden, false);
  assert.equal(noDefault.elements.get('save-outfit')!.disabled, false);
  noDefault.elements.get('save-outfit')!.dispatch('click');
  await noDefault.flush();
  const nonEmptyWrites = requestParams(noDefault, 'com.google.antigravity/resources/write');
  assert.equal(nonEmptyWrites.length, 1, 'different named outfit save writes once');
  assert.equal((JSON.parse(String(nonEmptyWrites[0]!.text)) as RigBundle).defaultOutfit, 'adventurer_tunic');
  assert.equal(noDefault.elements.get('dirty-dot')!.hidden, true);
  assert.equal(noDefault.elements.get('save-outfit')!.hidden, true);

  for (const [locale, expectedHint, expectedNote] of [
    ['en-US', 'Host is read-only — cannot save', 'Base body cannot be saved as default'],
    ['zh-CN', '宿主为只读，无法保存', '基础素体不可设为默认装扮'],
  ] as const) {
    const roRig = loadRig(SIDE_CHIBI_RIG_PATH);
    delete roRig.defaultOutfit;
    const readOnly = await runFileViewer({ rig: roRig, hostContext: { locale }, file });
    readOnly.elements.get('outfit')!.value = 'adventurer_tunic';
    readOnly.elements.get('outfit')!.dispatch('change');
    await readOnly.flush();
    assert.equal(readOnly.elements.get('dirty-dot')!.hidden, false);
    assert.equal(readOnly.elements.get('save-outfit')!.hidden, true);
    assert.equal(readOnly.elements.get('save-outfit')!.disabled, true);
    assert.equal(readOnly.elements.get('save-status')!.textContent, expectedHint);

    readOnly.elements.get('outfit')!.value = 'base';
    readOnly.elements.get('outfit')!.dispatch('change');
    await readOnly.flush();
    assert.equal(readOnly.elements.get('dirty-dot')!.hidden, true);
    assert.equal(readOnly.elements.get('save-outfit')!.hidden, true);
    assert.equal(readOnly.elements.get('save-outfit')!.disabled, true);
    assert.equal(readOnly.elements.get('dirty-label')!.textContent, expectedNote);
    assert.equal(readOnly.elements.get('save-status')!.textContent, '');
    readOnly.elements.get('save-outfit')!.dispatch('click');
    await readOnly.flush();
    assert.equal(requestParams(readOnly, 'com.google.antigravity/resources/write').length, 0);
  }
});

test('T7 views send numeric JSON-RPC ids and baseline availableDisplayModes', async () => {
  const file = { name: 'hero.pxsrig', resourceUri: 'antigravity-file://uuid/hero.pxsrig' };
  const harnesses = [
    await runPreview({ hostContext: { displayMode: 'inline' } }),
    await runStudio({ hostContext: { displayMode: 'aux_pane' } }),
    await runFileViewer({ hostContext: { displayMode: 'inline' }, file }),
  ];
  for (const harness of harnesses) {
    const ids = harness.posted.map((entry) => entry.message.id).filter((id) => id !== undefined);
    assert.ok(ids.length >= 2);
    for (const id of ids) assert.equal(typeof id, 'number', `request id must be numeric, got ${String(id)}`);
    assert.deepEqual(ids, ids.map((_, index) => index + 1), 'request ids auto-increment from 1');
    const init = requestParams(harness, 'ui/initialize')[0]!;
    assert.deepEqual(Array.from(asRecord(init.appCapabilities).availableDisplayModes as unknown[]), ['inline', 'fullscreen', 'pip']);
  }
});

test('T7 studio timeline aria-label names the timeline and per-frame labels localize', async () => {
  const harness = await runStudio({ hostContext: { displayMode: 'aux_pane', locale: 'en-US' } });
  const timeline = harness.elements.get('timeline')!;
  assert.ok(timeline.children.length > 0);
  assert.equal(timeline.getAttribute('aria-label'), 'Frame timeline');
  assert.equal(timeline.children[0]!.getAttribute('aria-label'), 'Frame 1');
  assert.equal(timeline.children[1]!.getAttribute('aria-label'), 'Frame 2');

  harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { locale: 'zh-CN' } });
  await harness.flush();
  assert.equal(timeline.getAttribute('aria-label'), '帧时间轴');
  assert.equal(timeline.children[0]!.getAttribute('aria-label'), '第 1 帧');
  assert.equal(timeline.children[1]!.getAttribute('aria-label'), '第 2 帧');
});

test('T8 inline footer stays single-line and non-overflowing across default, Refine-open, and sent states', async () => {
  const views = await loadViews();
  const styleMatch = views.previewCard.match(/<style>([\s\S]*?)<\/style>/);
  assert.ok(styleMatch, 'preview-card has inline style block');
  const css = styleMatch[1]!;
  const ruleBody = (selector: string): string => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = css.match(new RegExp(`(?:^|\\n)\\s*${escaped}\\s*\\{([^}]*)\\}`));
    assert.ok(match, `CSS rule found for ${selector}`);
    return match[1]!;
  };
  const footerRule = ruleBody('.inline-footer');
  assert.match(footerRule, /height:\s*44px/, 'footer has fixed 44px height');
  const feedbackRule = ruleBody('#feedback-status');
  assert.match(feedbackRule, /white-space:\s*nowrap/, 'feedback status is single-line non-wrapping');
  assert.match(feedbackRule, /overflow:\s*hidden/, 'feedback status clips overflow instead of wrapping');
  assert.doesNotMatch(feedbackRule, /overflow-wrap/, 'feedback status does not break words onto new lines');
  const composerRule = ruleBody('.refine-composer');
  assert.match(composerRule, /position:\s*absolute/, 'Refine composer overlays instead of growing document height');

  const harness = await runPreview({
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'inline', locale: 'en-US' },
  });
  const { elements } = harness;
  const composer = elements.get('refine-composer')!;
  const feedback = elements.get('feedback-status')!;
  const assertFooterClean = (label: string) => {
    for (const el of [composer, feedback, elements.get('use-in-project')!, elements.get('refine-toggle')!]) {
      assert.ok(!/overflow/.test(el.className), `${label}: no overflow class on ${el.id}`);
    }
    assert.ok(!/\n/.test(feedback.textContent), `${label}: feedback status has no line break`);
    assert.equal(elements.get('use-in-project')!.hidden, false, `${label}: Use in Project visible`);
    assert.equal(elements.get('refine-toggle')!.hidden, false, `${label}: Refine… visible`);
  };

  assert.equal(composer.hidden, true);
  assertFooterClean('default');

  elements.get('refine-toggle')!.dispatch('click');
  await harness.flush();
  assert.equal(composer.hidden, false, 'Refine-open expands composer');
  assert.equal(elements.get('refine-input')!.hidden, false);
  assert.equal(elements.get('refine-send')!.hidden, false);
  for (const tag of ['silhouette', 'motion', 'colors', 'outfit']) {
    assert.equal(elements.get('refine-tag-' + tag)!.hidden, false, `Refine-open tag ${tag} visible`);
  }
  assertFooterClean('refine-open');

  elements.get('refine-tag-colors')!.dispatch('click');
  elements.get('refine-input')!.value = 'Brighter cape';
  elements.get('refine-input')!.dispatch('input');
  elements.get('refine-send')!.dispatch('click');
  await harness.flush();
  assert.equal(composer.hidden, true, 'composer closes after send');
  assert.equal(feedback.textContent, 'Sent to chat.');
  assertFooterClean('sent-after-refine');
  const refineMsg = asRecord((requestParams(harness, 'ui/message')[0]!.content as unknown[])[0]);
  const refineText = String(refineMsg.text);
  const inlineTitle = elements.get('rig-title')!.textContent;
  assert.ok(refineText.startsWith(`Refine ${inlineTitle} (`), `inline Refine uses friendly view label: ${refineText}`);
  assert.match(refineText, /^Refine [^()]+ \(action=[^)]+\): \[Colors\] Brighter cape$/);
  assert.doesNotMatch(refineText, /^Refine side_chibi_64_mvp\b/, 'inline Refine label is not raw rig id');

  elements.get('use-in-project')!.dispatch('click');
  await harness.flush();
  assert.equal(requestParams(harness, 'ui/message').length, 2);
  assert.equal(feedback.textContent, 'Sent to chat.');
  assertFooterClean('sent-after-use-in-project');

  // Long-path Use in Project after long failure text still keeps textContent single-line and non-wrapping.
  harness.deliver({
    jsonrpc: '2.0',
    method: 'ui/notifications/host-context-changed',
    params: { locale: 'zh-CN' },
  });
  await harness.flush();
  elements.get('use-in-project')!.dispatch('click');
  await harness.flush();
  assert.equal(feedback.textContent, '已发送到对话');
  assertFooterClean('zh-sent');

  // P-8: aux_pane uses the same friendly-label Refine prefix format.
  const aux = await runStudio({ hostCapabilities: { message: { text: {} } }, hostContext: { displayMode: 'aux_pane' } });
  aux.elements.get('refine-toggle')!.dispatch('click');
  aux.elements.get('refine-input')!.value = 'Brighter cape';
  aux.elements.get('refine-input')!.dispatch('input');
  aux.elements.get('refine-send')!.dispatch('click');
  await aux.flush();
  const auxRefine = String(asRecord((requestParams(aux, 'ui/message')[0]!.content as unknown[])[0]).text);
  assert.match(auxRefine, /^Refine [^()]+\(action=[^)]+\): Brighter cape$/, `aux Refine format consistent: ${auxRefine}`);
  assert.doesNotMatch(auxRefine, /^Refine side_chibi_64_mvp\b/);
});

function snippetSrcOf(tab: 'html' | 'js' | 'react', text: string): string {
  const match = tab === 'js' ? text.match(/loadRig\("([^"]+)"\)/) : text.match(/\bsrc="([^"]+)"/);
  assert.ok(match, `expected snippet ${tab} to carry a src reference: ${text}`);
  return match[1]!;
}

function useInProjectRefs(text: string): { path: string | undefined; src: string | undefined } {
  return { path: text.match(/\spath=([^\s]+)/)?.[1], src: text.match(/\ssrc="([^"]+)"/)?.[1] };
}

test('T10 builtin demo rigs use identical builtin:<id> across Details path, Get Code, and Use in Project', async () => {
  const expected = 'builtin:side_chibi_64_mvp';
  const source = { kind: 'builtin', id: 'side_chibi_64_mvp', label: 'Side Chibi 64' };
  const sideRig = loadRig(SIDE_CHIBI_RIG_PATH);

  assert.equal(buildRigSourceRef({ source, rigId: 'side_chibi_64_mvp' }), expected);
  assert.equal(
    buildDetailsSpecs({ source, rig: sideRig, rigId: 'side_chibi_64_mvp' }).find((s) => s.key === 'path')?.value,
    expected,
  );

  for (const run of [runPreview, runStudio]) {
    for (const displayMode of ['inline', 'aux_pane']) {
      const harness = await run({
        hostCapabilities: { message: { text: {} } },
        hostContext: { displayMode, locale: 'en-US' },
        source,
      });
      if (run === runStudio) {
        harness.elements.get('details-toggle')!.dispatch('click');
        assert.equal(specValue(harness, 'path'), expected, `Details path row must be ${expected} (${displayMode})`);
        harness.dispatchKey('Escape');
        await harness.flush();
      }

      harness.elements.get('code-toggle')!.dispatch('click');
      for (const tab of ['html', 'js', 'react'] as const) {
        harness.elements.get(`code-tab-${tab}`)!.dispatch('click');
        const snippet = harness.elements.get('code-snippet')!.textContent;
        assert.equal(snippetSrcOf(tab, snippet), expected, `Get Code ${tab} src must match builtin ref`);
        assert.doesNotMatch(snippet, /\.\/side_chibi_64_mvp\.pxsrig/);
      }
      harness.dispatchKey('Escape');
      await harness.flush();

      harness.elements.get('use-in-project')!.dispatch('click');
      await harness.flush();
      const messages = requestParams(harness, 'ui/message');
      assert.equal(messages.length, 1);
      assert.equal(messages[0]!.role, 'user');
      const content = messages[0]!.content as unknown[];
      assert.equal(content.length, 1);
      const text = String(asRecord(content[0]).text);
      assert.deepEqual(useInProjectRefs(text), { path: expected, src: expected }, `Use in Project path/src (${displayMode}): ${text}`);
      assert.doesNotMatch(text, /\.\/side_chibi_64_mvp\.pxsrig/);
    }
  }
});

test('T10 workspace rigs keep identical real ./ paths across Details path, Get Code, and Use in Project', async () => {
  const expected = './public/rigs/hero.pxsrig';
  const source = { kind: 'path', id: 'public/rigs/hero.pxsrig', path: 'public/rigs/hero.pxsrig' };
  assert.equal(buildRigSourceRef({ source, path: source.path }), expected);

  for (const run of [runPreview, runStudio]) {
    const harness = await run({
      hostCapabilities: { message: { text: {} } },
      hostContext: { displayMode: 'aux_pane' },
      source,
    });
    if (run === runStudio) {
      assert.equal(specValue(harness, 'path'), expected);
      harness.dispatchKey('Escape');
    }
    harness.elements.get('code-toggle')!.dispatch('click');
    for (const tab of ['html', 'js', 'react'] as const) {
      harness.elements.get(`code-tab-${tab}`)!.dispatch('click');
      assert.equal(snippetSrcOf(tab, harness.elements.get('code-snippet')!.textContent), expected);
    }
    harness.dispatchKey('Escape');
    harness.elements.get('use-in-project')!.dispatch('click');
    await harness.flush();
    const text = String(asRecord((requestParams(harness, 'ui/message')[0]!.content as unknown[])[0]).text);
    assert.deepEqual(useInProjectRefs(text), { path: expected, src: expected });
  }
});

test('T10 studio rig-source resolver resolves builtin:<id> via loadRigSource, MCP pxs_read_rig, and loadRig transport', async () => {
  assert.equal(parseBuiltinRigRef('builtin:side_chibi_64_mvp'), 'side_chibi_64_mvp');
  assert.equal(parseBuiltinRigRef('builtin:'), null);
  assert.equal(parseBuiltinRigRef('builtin:../escape'), null);
  assert.equal(parseBuiltinRigRef('builtin:a/b'), null);
  assert.equal(parseBuiltinRigRef('public/rigs/hero.pxsrig'), null);

  const byRigId = loadRigSource({ rigId: 'side_chibi_64_mvp', pluginRoot: REPO_ROOT });
  assert.equal(byRigId.ok, true);
  for (const input of [
    { path: 'builtin:side_chibi_64_mvp', pluginRoot: REPO_ROOT, workspaceRoot: REPO_ROOT },
    { rigId: 'builtin:side_chibi_64_mvp', pluginRoot: REPO_ROOT, workspaceRoot: REPO_ROOT },
  ]) {
    const resolved = loadRigSource(input);
    assert.equal(resolved.ok, true, `loadRigSource must resolve builtin:<id>: ${JSON.stringify(resolved)}`);
    if (!resolved.ok) continue;
    assert.equal(resolved.source.kind, 'builtin');
    assert.equal(resolved.source.id, 'side_chibi_64_mvp');
    assert.equal(resolved.rig.id, 'side_chibi_64_mvp');
    assert.deepEqual(resolved.rig, byRigId.ok ? byRigId.rig : null);
  }
  const missing = loadRigSource({ path: 'builtin:missing_builtin_rig', pluginRoot: REPO_ROOT });
  assert.deepEqual(missing.ok ? null : missing.code, 'NOT_FOUND');
  const traversal = loadRigSource({ path: 'builtin:../escape', pluginRoot: REPO_ROOT });
  assert.deepEqual(traversal.ok ? null : traversal.code, 'INVALID_INPUT');

  // Real rebuilt MCP bundle: pxs_read_rig resolves builtin:<id> end to end.
  const client = startResourceClient();
  try {
    const init = await client.request('initialize', {
      protocolVersion: '2025-11-25',
      capabilities: { extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: [UI_MIME] } } },
      clientInfo: { name: 't10-builtin-resolver-test', version: '1.0.0' },
    });
    assert.equal(init.error, undefined);
    for (const args of [{ path: 'builtin:side_chibi_64_mvp' }, { rigId: 'builtin:side_chibi_64_mvp' }]) {
      const read = await client.request('tools/call', { name: 'pxs_read_rig', arguments: args });
      assert.equal(read.error, undefined);
      const result = asRecord(read.result);
      assert.notEqual(result.isError, true, `pxs_read_rig(${JSON.stringify(args)}) failed: ${JSON.stringify(result)}`);
      const sc = asRecord(result.structuredContent);
      assert.equal(asRecord(sc.source).kind, 'builtin');
      assert.equal(asRecord(sc.source).id, 'side_chibi_64_mvp');
      assert.equal(asRecord(sc.rig).id, 'side_chibi_64_mvp');
    }
  } finally {
    await client.close();
  }

  // Runtime loadRig() accepts builtin:<id> through a builtin-aware fetch transport backed by loadRigSource.
  const builtinFetch: typeof fetch = async (input) => {
    const loaded = loadRigSource({ path: String(input), pluginRoot: REPO_ROOT, workspaceRoot: REPO_ROOT });
    if (!loaded.ok) return new Response(loaded.message, { status: 404 });
    return new Response(JSON.stringify(loaded.rig), { status: 200 });
  };
  const loadedViaRuntime = await loadRuntimeRig('builtin:side_chibi_64_mvp', undefined, builtinFetch);
  assert.equal(loadedViaRuntime.id, 'side_chibi_64_mvp');
  // Plain loadRig() without a builtin transport rejects explicitly (standard fetch has no builtin: handler).
  await assert.rejects(loadRuntimeRig('builtin:side_chibi_64_mvp'));
});

test('T10 long-path top bar keeps full friendly title without Varian... truncation', async () => {
  const longRelPath = 'public/rigs/deep_workspace_character_variants/variant_alpha_0000000000/variant_beta_00000000000/variant_gamma_0000000000/variant_delta_000000000000/city_ranger_outfit.pxsrig';
  assert.equal(
    rigDisplayTitle({ source: { kind: 'path', path: longRelPath }, rigId: 'side_chibi_64_mvp' }),
    'City Ranger Outfit',
  );

  const inline = await runPreview({
    source: { kind: 'path', id: longRelPath, path: longRelPath },
    hostContext: { displayMode: 'inline' },
  });
  assert.equal(inline.elements.get('rig-title')!.textContent, 'City Ranger Outfit');
  assert.doesNotMatch(inline.elements.get('rig-title')!.textContent, /\.\.\.|Varian/);
  assert.equal(inline.elements.get('rig-title')!.getAttribute('title'), 'City Ranger Outfit');

  const sideRig = loadRig(SIDE_CHIBI_RIG_PATH);
  const aux = await runStudio({
    workspaceRigs: [{ id: 'city_ranger_long', path: longRelPath }],
    hostContext: { displayMode: 'aux_pane' },
    onRequest(method, params) {
      if (method === 'tools/call' && params.name === 'pxs_read_rig') {
        const args = asRecord(params.arguments);
        if (typeof args.path === 'string') {
          return {
            result: {
              content: [{ type: 'text', text: 'ok' }],
              structuredContent: { rig: sideRig, source: { kind: 'path', id: args.path, path: args.path } },
            },
          };
        }
      }
      return undefined;
    },
  });
  aux.elements.get('rig-switcher-btn')!.dispatch('click');
  const workspaceButton = findAllInTree(aux.elements.get('rig-switcher-menu')!, (el) => el.tagName === 'BUTTON' && Boolean(el.getAttribute('data-rig-key')?.startsWith('path:')))[0]!;
  workspaceButton.dispatch('click');
  await aux.flush();
  assert.equal(aux.elements.get('switcher-label')!.textContent, 'City Ranger Outfit');
  assert.doesNotMatch(aux.elements.get('switcher-label')!.textContent, /\.\.\.|Varian/);
  assert.equal(aux.elements.get('switcher-label')!.getAttribute('title'), 'City Ranger Outfit');
  // Full relative path remains unchanged in Get Code and Details for the long-path workspace rig.
  assert.equal(aux.elements.get('code-path')!.textContent, `./${longRelPath}`);
  assert.equal(specValue(aux, 'path'), `./${longRelPath}`);
});

function buttonClassAttr(html: string, id: string): string {
  const tag = html.match(new RegExp(`<button\\b[^>]*id="${id}"[^>]*>`))?.[0];
  assert.ok(tag, `button #${id} markup exists`);
  return tag!.match(/\bclass="([^"]*)"/)?.[1] || '';
}

test('T11 CE-1 .pxs-btn.icon-btn overrides shared button padding and refresh stays clickable in global and aux_pane', async () => {
  const views = await loadViews();
  const rule = views.studio.match(/\.pxs-btn\.icon-btn\s*\{([^}]*)\}/);
  assert.ok(rule, 'studio.html defines higher-specificity .pxs-btn.icon-btn rule');
  const body = rule![1]!;
  assert.match(body, /width:\s*26px\b/);
  assert.match(body, /height:\s*26px\b/);
  assert.match(body, /padding:\s*0\b/);
  assert.match(body, /flex-shrink:\s*0\b/);
  // Shared tokens are injected at the end of <head>, so .pxs-btn (0,1,0) must lose to .pxs-btn.icon-btn (0,2,0).
  assert.ok(views.studio.indexOf('id="pxs-atelier-shared"') > views.studio.indexOf('.pxs-btn.icon-btn'), 'shared tokens style tag follows view stylesheet');
  for (const id of ['refresh', 'refine-close']) {
    const cls = buttonClassAttr(views.studio, id);
    assert.ok(cls.split(/\s+/).includes('pxs-btn') && cls.split(/\s+/).includes('icon-btn'), `#${id} is covered by .pxs-btn.icon-btn`);
  }
  const refreshTag = views.studio.match(/<button\b[^>]*id="refresh"[^>]*>([\s\S]*?)<\/button>/)?.[0] || '';
  assert.match(refreshTag, /<svg\b[^>]*width="14"[^>]*height="14"/, '#refresh svg is 14x14');

  const harness = await runStudio({ hostContext: { displayMode: 'aux_pane' } });
  const refresh = harness.elements.get('refresh')!;
  assert.equal(refresh.hidden, false, 'aux_pane: #refresh visible');
  const before = harness.requests.filter((r) => r.method === 'tools/call' && r.params.name === 'pxs_list_rigs').length;
  refresh.dispatch('click');
  await harness.flush();
  const after = harness.requests.filter((r) => r.method === 'tools/call' && r.params.name === 'pxs_list_rigs').length;
  assert.ok(after > before, 'aux_pane: clicking #refresh reloads rig listings');
});

test('T11 CE-3 Details and Get Code classes match file vs aux_pane/inline ruling', async () => {
  const views = await loadViews();
  for (const [label, html] of [['file', views.fileViewer], ['aux_pane', views.studio]] as const) {
    const detailsCls = buttonClassAttr(html, 'details-toggle');
    assert.ok(detailsCls.split(/\s+/).includes('pxs-btn-ghost'), `${label}: Details uses pxs-btn-ghost`);
  }
  const fileCodeCls = buttonClassAttr(views.fileViewer, 'code-toggle').split(/\s+/);
  assert.ok(fileCodeCls.includes('pxs-btn') && fileCodeCls.includes('pxs-btn-outline'), 'file: Get Code uses pxs-btn-outline');
  assert.ok(!views.fileViewer.includes('#code-toggle.pxs-btn-outline[aria-expanded="false"]'), 'file: closed Get Code outline is not visually stripped');

  const inlineCodeCls = buttonClassAttr(views.previewCard, 'code-toggle').split(/\s+/);
  assert.ok(inlineCodeCls.includes('pxs-btn') && inlineCodeCls.includes('pxs-btn-ghost'), 'inline: Get Code uses quiet pxs-btn-ghost');

  const studioDefaultCodeCls = buttonClassAttr(views.studio, 'code-toggle').split(/\s+/);
  assert.ok(studioDefaultCodeCls.includes('pxs-btn') && !studioDefaultCodeCls.includes('pxs-btn-outline'), 'studio default (aux_pane) Get Code uses neutral pxs-btn');

  const global = await runStudio({ hostContext: { displayMode: 'global' } });
  assert.equal(global.elements.get('code-toggle')!.hidden, true, 'global Hub hides project Get Code button');
  assert.equal(global.elements.get('details-toggle')!.hidden, true, 'global Hub hides project Details button');

  const aux = await runStudio({ hostContext: { displayMode: 'aux_pane' } });
  assert.ok(!aux.elements.get('code-toggle')!.className.split(/\s+/).includes('pxs-btn-outline'), 'runtime aux_pane Get Code stays neutral');
});

test('T12 preview-card preserves structuredContent.file.name in Get Code and Use in Project without leaking to later loads', async () => {
  const harness = await runPreview({ hostCapabilities: { message: { text: {} } } });
  const rig = loadRig(SIDE_CHIBI_RIG_PATH);
  harness.deliver({
    jsonrpc: '2.0',
    method: 'ui/notifications/tool-result',
    params: {
      structuredContent: {
        rig,
        source: { kind: 'file', id: 'antigravity-file://uuid/hero' },
        file: { name: 'hero.pxsrig' },
      },
    },
  });
  await harness.flush();

  harness.elements.get('code-toggle')!.dispatch('click');
  for (const tab of ['html', 'js', 'react'] as const) {
    harness.elements.get(`code-tab-${tab}`)!.dispatch('click');
    assert.equal(snippetSrcOf(tab, harness.elements.get('code-snippet')!.textContent), './hero.pxsrig');
  }
  harness.dispatchKey('Escape');
  await harness.flush();

  harness.elements.get('use-in-project')!.dispatch('click');
  await harness.flush();
  const messages = requestParams(harness, 'ui/message');
  assert.equal(messages.length, 1);
  const content = messages[0]!.content as unknown[];
  const text = String(asRecord(content[0]).text);
  assert.deepEqual(useInProjectRefs(text), { path: './hero.pxsrig', src: './hero.pxsrig' });
  assert.ok(!text.includes(`./${rig.id}.pxsrig`), 'Use in Project must not fall back to fabricated rigId path');

  harness.deliver({
    jsonrpc: '2.0',
    method: 'ui/notifications/tool-result',
    params: { structuredContent: { rig, source: { kind: 'builtin', id: 'side_chibi_64_mvp' } } },
  });
  await harness.flush();
  harness.elements.get('code-toggle')!.dispatch('click');
  assert.match(harness.elements.get('code-path')!.textContent, /builtin:side_chibi_64_mvp/);
});

test('T12 thumbnail cache key separates explicit base body from default outfit and direction changes', () => {
  const rig = loadRig(COZY_PILOT_RIG_PATH);
  let toDataUrlCalls = 0;
  const makeCanvas = (width: number, height: number): CanvasLike => {
    let draws = 0;
    return {
      width,
      height,
      toDataURL() {
        toDataUrlCalls += 1;
        return `data:image/png;base64,THUMB_${toDataUrlCalls}_${draws}`;
      },
      getContext() {
        return {
          imageSmoothingEnabled: false,
          clearRect() {},
          putImageData() {},
          createImageData(w: number, h: number) {
            return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } as ImageData;
          },
          drawImage() { draws += 1; },
        };
      },
    } as unknown as CanvasLike;
  };
  const doc = {
    createElement(tag: string) {
      assert.equal(tag, 'canvas');
      return makeCanvas(32, 32);
    },
  } as unknown as Document;

  const baseBody = renderRigThumbnailDataUrl(rig, { document: doc, actionName: 'walk', outfitName: '' });
  const defaultOutfit = renderRigThumbnailDataUrl(rig, { document: doc, actionName: 'walk' });
  const dirE = renderRigThumbnailDataUrl(rig, { document: doc, actionName: 'walk', directionName: 'E' });
  const dirS = renderRigThumbnailDataUrl(rig, { document: doc, actionName: 'walk', directionName: 'S' });
  for (const url of [baseBody, defaultOutfit, dirE, dirS]) assert.ok(url.startsWith('data:image/png;base64,'));
  assert.equal(new Set([baseBody, defaultOutfit, dirE]).size, 3, 'base body, default outfit, and direction E must render and cache separately');
  assert.equal(dirS, defaultOutfit, 'explicit S and omitted direction share the same S render cache entry');

  const callsBeforeRepeat = toDataUrlCalls;
  assert.equal(renderRigThumbnailDataUrl(rig, { document: doc, actionName: 'walk' }), defaultOutfit);
  assert.equal(toDataUrlCalls, callsBeforeRepeat, 'identical options should hit the thumbnail cache');
});

// --- Wave 15 hotfix: Studio global layout detection ---

function assertStudioGlobalLayout(harness: Harness): void {
  const { elements } = harness;
  assert.equal(elements.get('app')!.getAttribute('data-mode'), 'global');
  assert.equal(isElementShown(elements.get('hub')!), true, 'global shows Global Hub');
  assert.equal(isElementShown(elements.get('hub-brand')!), true, 'global shows Hub brand bar');
  assert.equal(isElementShown(elements.get('body-wrap')!), false, 'global hides project stage and library');
  assert.equal(isElementShown(elements.get('aux-switcher')!), false, 'global hides compact switcher');
  assert.equal(isElementShown(elements.get('copilot-footer')!), false, 'global has no chat footer');
  assert.equal(elements.get('hub-skills-grid')!.children.length, 4);
  assert.equal(elements.get('hub-vfx-grid')!.children.length, 19);
  const tmplGroups = elements.get('hub-tmpl-grid')!.children;
  assert.equal(tmplGroups.length, 3);
  assert.deepEqual(
    tmplGroups.map((el) => el.getAttribute('data-template-group')),
    ['side2', 'dir4', 'dir8'],
  );
  assert.equal(findAllInTree(elements.get('hub-tmpl-grid')!, (el) => Boolean(el.getAttribute('data-template-id'))).length, 9);
}

test('studio omitted displayMode falls back to global at >=800px viewport', async () => {
  const harness = await runStudio({ hostCapabilities: {}, innerWidth: 1180 });
  assertStudioGlobalLayout(harness);
});

test('studio inline displayMode without chat capability uses global at >=800px viewport', async () => {
  const harness = await runStudio({ hostCapabilities: {}, hostContext: { displayMode: 'inline' }, innerWidth: 1180 });
  assertStudioGlobalLayout(harness);
});

test('studio aux_pane displayMode without chat capability uses global at >=800px viewport', async () => {
  const harness = await runStudio({ hostCapabilities: {}, hostContext: { displayMode: 'aux_pane' }, innerWidth: 1180 });
  assertStudioGlobalLayout(harness);
});

test('studio aux_pane and inline with chat capability stay compact and keep chat actions enabled at 480px and 960px', async () => {
  for (const displayMode of ['aux_pane', 'inline'] as const) {
    for (const innerWidth of [480, 960]) {
      const harness = await runStudio({
        hostCapabilities: { message: { text: {} } },
        hostContext: { displayMode },
        innerWidth,
      });
      const { elements } = harness;
      assert.equal(elements.get('app')!.getAttribute('data-mode'), 'aux_pane', `${displayMode}@${innerWidth}px stays aux_pane`);
      assert.equal(isElementShown(elements.get('aux-switcher')!), true, `${displayMode}@${innerWidth}px shows switcher`);
      assert.equal(elements.get('library'), undefined, `${displayMode}@${innerWidth}px has no library sidebar`);
      assert.equal(isElementShown(elements.get('copilot-footer')!), true, `${displayMode}@${innerWidth}px shows chat footer`);
      const useBtn = elements.get('use-in-project')!;
      assert.equal(useBtn.disabled, false, `${displayMode}@${innerWidth}px: Use in Project stays enabled`);
      assert.equal(useBtn.textContent, 'Use in Project');
      const refineToggle = elements.get('refine-toggle')!;
      assert.equal(refineToggle.disabled, false, `${displayMode}@${innerWidth}px: Refine stays enabled`);
      assert.equal(refineToggle.textContent, 'Refine…');
    }
  }
});

test('studio dynamic resize crossing 800px toggles global and aux_pane and closes the switcher menu', async () => {
  for (const displayMode of ['inline', undefined] as const) {
    const harness = await runStudio({
      hostCapabilities: {},
      hostContext: displayMode ? { displayMode } : {},
      innerWidth: 480,
    });
    const { elements } = harness;
    assert.equal(elements.get('app')!.getAttribute('data-mode'), 'aux_pane', `${displayMode}: starts compact at 480px`);
    const switcherBtn = elements.get('rig-switcher-btn')!;
    switcherBtn.dispatch('click');
    assert.equal(elements.get('rig-switcher-menu')!.hidden, false, 'switcher menu opens in aux_pane');
    assert.equal(switcherBtn.getAttribute('aria-expanded'), 'true');

    harness.dispatchResize(1180);
    assertStudioGlobalLayout(harness);
    assert.equal(elements.get('rig-switcher-menu')!.hidden, true, 'global resize closes switcher menu');
    assert.equal(switcherBtn.getAttribute('aria-expanded'), 'false');

    harness.dispatchResize(480);
    assert.equal(elements.get('app')!.getAttribute('data-mode'), 'aux_pane', 'shrinking back restores aux_pane');
    assert.equal(elements.get('library'), undefined);
    assert.equal(isElementShown(elements.get('aux-switcher')!), true);
    assert.equal(isElementShown(elements.get('copilot-footer')!), true);
    assert.ok(!elements.get('code-toggle')!.className.split(/\s+/).includes('pxs-btn-outline'), 'aux_pane Get Code stays neutral');
  }
});

// --- Wave 16 Task 4: Shared Spatial Canvas Workbench (aux_pane & .pxsrig file-viewer) ---

test('W16 Spatial Canvas Workbench: zoom cap 6x, wheel/dblclick, Appearance auto-collapse (<520px and wide drawer open), and mutually exclusive drawers', async () => {
  // Narrow pane (480px): Appearance auto-collapses to compact capsule, drawer floats.
  const narrow = await runStudio({
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane', theme: 'dark' },
    innerWidth: 480,
  });
  assert.equal(narrow.elements.get('appearance-panel')!.getAttribute('data-collapsed'), 'true', '<520px auto-collapses Appearance');
  assert.equal(narrow.elements.get('appearance-chip')!.hidden, false);
  narrow.elements.get('appearance-chip')!.dispatch('click');
  assert.equal(narrow.elements.get('appearance-panel')!.getAttribute('data-collapsed'), 'false', 'capsule toggles expansion manually');

  narrow.elements.get('rail-vfx')!.dispatch('click');
  assert.equal(narrow.elements.get('wb-drawer')!.hidden, false);
  assert.equal(narrow.elements.get('wb-drawer')!.getAttribute('data-floating'), 'true', '<520px drawer floats');
  assert.equal(narrow.elements.get('wb-panel-vfx')!.hidden, false);
  assert.equal(narrow.elements.get('wb-panel-tweak')!.hidden, true);
  // Mutually exclusive: opening Tweak closes VFX.
  narrow.elements.get('rail-tweak')!.dispatch('click');
  assert.equal(narrow.elements.get('wb-panel-vfx')!.hidden, true);
  assert.equal(narrow.elements.get('wb-panel-tweak')!.hidden, false);
  narrow.dispatchKey('Escape');
  assert.equal(narrow.elements.get('wb-drawer')!.hidden, true, 'Esc closes active drawer');

  // Wide pane (760px): Appearance starts expanded, auto-collapses when right drawer opens (OD-001 Q2).
  const wide = await runStudio({
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane', theme: 'dark' },
    innerWidth: 760,
  });
  const we = wide.elements;
  assert.equal(we.get('appearance-panel')!.getAttribute('data-collapsed'), 'false', '760px wide starts expanded');
  we.get('rail-vfx')!.dispatch('click');
  assert.equal(we.get('wb-drawer')!.getAttribute('data-floating'), 'false', '760px drawer docks');
  assert.equal(we.get('appearance-panel')!.getAttribute('data-collapsed'), 'true', 'wide drawer open auto-collapses Appearance (OD-001 Q2)');
  we.get('wb-drawer-close')!.dispatch('click');
  assert.equal(we.get('appearance-panel')!.getAttribute('data-collapsed'), 'false', 'closing drawer restores Appearance');

  // Wheel zoom and double-click auto-fit strictly capped at 6x.
  const canvas = we.get('canvas')!;
  for (let i = 0; i < 10; i++) we.get('stage')!.dispatch('wheel', { deltaY: -100, preventDefault() {} });
  assert.equal(canvas.width, 64 * 6, 'wheel zoom capped at 6x');
  assert.equal(we.get('zoom-label')!.textContent, '6×');
  we.get('stage')!.dispatch('dblclick');
  assert.ok(canvas.width <= 64 * 6, 'dblclick auto-fit <= 6x');
  we.get('zoom-in')!.dispatch('click');
  assert.ok(canvas.width <= 64 * 6, 'zoom-in never exceeds 6x');

  // Transport controls: speed options (0.25x..2x), loop toggle, scrub bar.
  assert.deepEqual(we.get('speed-select')!.children.map((o) => o.value), ['0.25', '0.5', '1', '1.5', '2']);
  we.get('speed-select')!.value = '0.5';
  we.get('speed-select')!.dispatch('change');
  we.get('loop-toggle')!.dispatch('click');
  assert.equal(we.get('loop-toggle')!.getAttribute('aria-pressed'), 'true');
  assert.equal(we.get('wb-bottom-stack')!.children[0]!.id, 'wb-action-compass', 'Action+compass stacked directly above transport');
  assert.equal(we.get('wb-bottom-stack')!.children[1]!.id, 'transport-bar');
});

test('W16 Spatial Canvas Workbench: 19-VFX live overlay + Bind JSON + ui/message in aux_pane, copy-only hint in file-viewer', async () => {
  const aux = await runStudio({
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane', theme: 'dark' },
    innerWidth: 760,
  });
  const ae = aux.elements;
  const beforeSig = imageSignature(ae.get('canvas')!.lastSource?.imageData || undefined);
  ae.get('rail-vfx')!.dispatch('click');
  assert.equal(ae.get('wb-vfx-grid')!.children.length, 19, 'all 19 real VFX listed in drawer');
  assert.equal(ae.get('wb-vfx-controls')!.hidden, true);
  ae.get('wb-vfx-grid')!.children[0]!.dispatch('click');
  await aux.flush();
  assert.equal(ae.get('wb-vfx-controls')!.hidden, false);
  assert.equal(ae.get('rail-vfx-dot')!.hidden, false, 'active VFX dot lit on rail');
  assert.notEqual(imageSignature(ae.get('canvas')!.lastSource?.imageData || undefined), beforeSig, 'VFX overlay modifies live stage pixels');

  ae.get('wb-vfx-layer-back')!.dispatch('click');
  ae.get('wb-vfx-dx-plus')!.dispatch('click');
  ae.get('wb-vfx-dy-minus')!.dispatch('click');
  const bindJson = JSON.parse(ae.get('wb-vfx-json')!.textContent) as Record<string, unknown>;
  assert.equal(bindJson.layer, 'back');
  assert.deepEqual(bindJson.offset, { x: 1, y: -1 });

  assert.equal(ae.get('wb-vfx-send')!.hidden, false);
  ae.get('wb-vfx-send')!.dispatch('click');
  await aux.flush();
  const msgs = requestParams(aux, 'ui/message');
  assert.equal(msgs.length, 1);
  assert.match(String(asRecord((msgs[0]!.content as unknown[])[0]).text), /Bind VFX/);

  ae.get('wb-vfx-clear')!.dispatch('click');
  assert.equal(ae.get('rail-vfx-dot')!.hidden, true);

  // File viewer shows copy-only hint and hides Send button.
  const fv = await runFileViewer({ hostContext: { theme: 'dark' }, innerWidth: 720 });
  fv.elements.get('rail-vfx')!.dispatch('click');
  assert.equal(fv.elements.get('wb-vfx-grid')!.children.length, 19);
  fv.elements.get('wb-vfx-grid')!.children[0]!.dispatch('click');
  assert.equal(fv.elements.get('wb-vfx-send')!.hidden, true, 'file-viewer has no Send to Chat');
  assert.equal(fv.elements.get('wb-vfx-send-hint')!.hidden, false, 'file-viewer shows quiet copy-only hint');
});

test('W16 Spatial Canvas Workbench: Component Tweak (Shiba multi-weapon, nudge, arrow keys, outline presets, compare/reset, Delta JSON)', async () => {
  const shibaRig = loadRig(SHIBA_RIG_PATH);
  const harness = await runStudio({
    rig: shibaRig,
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane', theme: 'dark' },
    innerWidth: 760,
  });
  const { elements } = harness;
  const wSel = elements.get('weapon-select')!;
  assert.deepEqual(wSel.children.map((o) => o.value), ['', 'mini_pack', 'spirit_bell']);
  const baseSig = imageSignature(elements.get('canvas')!.lastSource?.imageData || undefined);
  // mini_pack sits on back socket (behind torso on S-facing); spirit_bell floats beside Shiba.
  wSel.value = 'mini_pack'; wSel.dispatch('change'); await harness.flush();
  elements.get('rail-tweak')!.dispatch('click');
  assert.equal(elements.get('wb-panel-tweak')!.hidden, false);
  elements.get('wb-tweak-layer-front')!.dispatch('click');
  await harness.flush();
  const packFrontSig = imageSignature(elements.get('canvas')!.lastSource?.imageData || undefined);
  assert.notEqual(packFrontSig, baseSig, 'mini_pack renders visible pixels when brought to front layer');
  wSel.value = 'spirit_bell'; wSel.dispatch('change'); await harness.flush();
  const bellSig = imageSignature(elements.get('canvas')!.lastSource?.imageData || undefined);
  assert.notEqual(bellSig, baseSig, 'spirit_bell renders visible pixels');
  assert.notEqual(bellSig, packFrontSig, 'mini_pack and spirit_bell render distinct pixels');
  // Switch back to mini_pack and reset layer so tweak delta assertions start from default.
  wSel.value = 'mini_pack'; wSel.dispatch('change'); await harness.flush();
  elements.get('wb-tweak-reset')!.dispatch('click');

  // Nudge buttons + arrow keys (±1px and Shift ±5px).
  elements.get('wb-tweak-dx-plus')!.dispatch('click');
  assert.equal(elements.get('wb-tweak-dx-val')!.textContent, '1px');
  harness.dispatchKey('ArrowRight', { shiftKey: true });
  assert.equal(elements.get('wb-tweak-dx-val')!.textContent, '6px');
  harness.dispatchKey('ArrowUp');
  assert.equal(elements.get('wb-tweak-dy-val')!.textContent, '-1px');
  elements.get('wb-tweak-layer-front')!.dispatch('click');
  assert.equal(elements.get('rail-tweak-dot')!.hidden, false, 'dirty tweak dot lit on rail');

  // Outline presets: auto / charcoal / umber / chalk (OD-001 Q3).
  const presets = findAllInTree(elements.get('wb-tweak-outline-presets')!, (el) => Boolean(el.getAttribute('data-outline-preset')));
  assert.deepEqual(presets.map((p) => p.getAttribute('data-outline-preset')), ['auto', 'charcoal', 'umber', 'chalk']);
  presets.find((p) => p.getAttribute('data-outline-preset') === 'chalk')!.dispatch('click');
  const delta = JSON.parse(elements.get('wb-tweak-json')!.textContent) as Record<string, unknown>;
  assert.equal(delta.dx, 6);
  assert.equal(delta.dy, -1);
  assert.equal(delta.layer, 'front');
  assert.equal(delta.outline, 'chalk');

  // Shiba has no separate hairLayers -> quiet note visible.
  assert.equal(elements.get('wb-tweak-hair-empty')!.hidden, false);

  // Hold-to-compare toggles original, Reset clears.
  elements.get('wb-tweak-compare')!.dispatch('pointerdown');
  assert.equal(elements.get('wb-tweak-compare')!.getAttribute('aria-pressed'), 'true');
  elements.get('wb-tweak-compare')!.dispatch('pointerup');
  assert.equal(elements.get('wb-tweak-compare')!.getAttribute('aria-pressed'), 'false');

  elements.get('wb-tweak-send')!.dispatch('click');
  await harness.flush();
  assert.match(String(asRecord((requestParams(harness, 'ui/message')[0]!.content as unknown[])[0]).text), /Apply socket\/layer tweak/);

  elements.get('wb-tweak-reset')!.dispatch('click');
  assert.equal(elements.get('wb-tweak-dx-val')!.textContent, '0px');
  assert.equal(elements.get('wb-tweak-dy-val')!.textContent, '0px');
  assert.equal(elements.get('rail-tweak-dot')!.hidden, true);
});

test('W16 Spatial Canvas Workbench: selecting weapon/hat before opening Tweak preserves selection and other slot', async () => {
  const shibaRig = loadRig(SHIBA_RIG_PATH);
  const harness = await runStudio({
    rig: shibaRig,
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane', theme: 'dark' },
    innerWidth: 760,
  });
  const { elements } = harness;
  const wSel = elements.get('weapon-select')!;
  const hSel = elements.get('headgear-select')!;
  const tGear = elements.get('wb-tweak-gear')!;
  assert.equal(elements.get('wb-panel-tweak')!.hidden, true, 'tweak drawer starts closed');

  // Select spirit_bell while drawer is closed, then open Component Tweak.
  wSel.value = 'spirit_bell';
  wSel.dispatch('change');
  await harness.flush();
  const bellBeforeSig = imageSignature(elements.get('canvas')!.lastSource?.imageData || undefined);
  assert.equal(wSel.value, 'spirit_bell');

  elements.get('rail-tweak')!.dispatch('click');
  await harness.flush();
  assert.equal(elements.get('wb-panel-tweak')!.hidden, false, 'tweak drawer opened');
  assert.equal(wSel.value, 'spirit_bell', 'Appearance weapon select preserves spirit_bell');
  assert.equal(tGear.value, 'spirit_bell', 'Tweak target selector syncs to spirit_bell');
  assert.equal(
    (JSON.parse(elements.get('wb-tweak-json')!.textContent) as Record<string, unknown>).gear,
    'spirit_bell',
    'Delta JSON targets spirit_bell',
  );
  assert.equal(
    imageSignature(elements.get('canvas')!.lastSource?.imageData || undefined),
    bellBeforeSig,
    'Opening Tweak does not revert rendered spirit_bell pixels',
  );

  // Close drawer, also select tiny_crown, then reopen Tweak: both slots remain equipped.
  elements.get('rail-tweak')!.dispatch('click');
  assert.equal(elements.get('wb-panel-tweak')!.hidden, true);
  hSel.value = 'tiny_crown';
  hSel.dispatch('change');
  await harness.flush();
  const bothBeforeSig = imageSignature(elements.get('canvas')!.lastSource?.imageData || undefined);
  elements.get('rail-tweak')!.dispatch('click');
  await harness.flush();
  assert.equal(wSel.value, 'spirit_bell', 'spirit_bell remains equipped when opening Tweak for tiny_crown');
  assert.equal(hSel.value, 'tiny_crown', 'tiny_crown remains equipped');
  assert.equal(tGear.value, 'tiny_crown', 'Tweak target selector syncs to most recently selected gear');
  assert.equal(
    imageSignature(elements.get('canvas')!.lastSource?.imageData || undefined),
    bothBeforeSig,
    'Opening Tweak preserves combined spirit_bell + tiny_crown pixels',
  );
});

test('W16 Spatial Canvas Workbench: Onion Skin, Review Overlay (>=4x grid + outer leader labels + baseline), and PNG strip export (1x/2x/4x)', async () => {
  const harness = await runFileViewer({
    rig: loadRig(SIDE_CHIBI_RIG_PATH),
    hostContext: { theme: 'dark' },
    innerWidth: 720,
  });
  const { elements } = harness;
  elements.get('rail-onion')!.dispatch('click');
  assert.equal(elements.get('rail-onion')!.getAttribute('aria-pressed'), 'true');

  // Review overlay at <4x disables pixel grid, at >=4x enables pixel grid + outer labels + baseline.
  elements.get('rail-inspect')!.dispatch('click');
  assert.equal(elements.get('inspect-canvas')!.hidden, false);
  for (let i = 0; i < 6; i++) elements.get('zoom-out')!.dispatch('click');
  assert.equal(elements.get('inspect-canvas')!.getAttribute('data-pixel-grid'), 'false');
  for (let i = 0; i < 3; i++) elements.get('zoom-in')!.dispatch('click'); // 4x
  assert.equal(elements.get('inspect-canvas')!.getAttribute('data-pixel-grid'), 'true', 'pixel grid enabled at >=4x');
  assert.ok(Number(elements.get('inspect-canvas')!.getAttribute('data-baseline-y')) > 0);
  assert.ok(Number(elements.get('inspect-canvas')!.getAttribute('data-label-count')) > 0, 'outer leader-line labels computed');

  // PNG strip export modal at 1x, 2x, 4x.
  elements.get('rail-export')!.dispatch('click');
  assert.equal(elements.get('export-modal')!.hidden, false);
  assert.match(elements.get('export-meta')!.textContent, /@ 2×$/);
  elements.get('export-scale-1')!.dispatch('click');
  assert.match(elements.get('export-meta')!.textContent, /@ 1×$/);
  elements.get('export-scale-4')!.dispatch('click');
  assert.match(elements.get('export-meta')!.textContent, /@ 4×$/);
  harness.dispatchKey('Escape');
  assert.equal(elements.get('export-modal')!.hidden, true, 'Esc closes export modal');
});

test('W16 QC1-F1/QC2-2: file-viewer saveDefaultOutfit reloads workbench cleanly via wb.reloadRig', async () => {
  const baseRig = loadRig(SIDE_CHIBI_RIG_PATH);
  delete baseRig.defaultOutfit;
  const nextOutfit = 'adventurer_tunic';
  let diskText = JSON.stringify(baseRig);
  const fv = await runFileViewer({
    hostContext: { locale: 'en-US', theme: 'dark', 'com.google.antigravity/resources': { write: true } },
    innerWidth: 720,
    onRequest: (method, params) => {
      if (method === 'resources/read') {
        return { result: { contents: [{ uri: String(params.uri || ''), mimeType: 'application/octet-stream', blob: Buffer.from(diskText, 'utf8').toString('base64') }] } };
      }
      if (method === 'com.google.antigravity/resources/write') {
        diskText = String(params.text || diskText);
        return { result: {} };
      }
      return undefined;
    },
  });
  const el = fv.elements;
  // Activate VFX overlay and outline tweak so both rail dots are lit before saving.
  el.get('rail-vfx')!.dispatch('click');
  el.get('wb-vfx-grid')!.children[0]!.dispatch('click');
  el.get('rail-tweak')!.dispatch('click');
  el.get('wb-tweak-outline-toggle')!.dispatch('click');
  assert.equal(el.get('rail-vfx-dot')!.hidden, false, 'VFX dot lit before save');
  assert.equal(el.get('rail-tweak-dot')!.hidden, false, 'tweak dot lit before save');

  el.get('outfit')!.value = nextOutfit;
  el.get('outfit')!.dispatch('change');
  await fv.flush();
  assert.equal(el.get('save-outfit')!.hidden, false);
  el.get('save-outfit')!.dispatch('click');
  await fv.flush();

  assert.equal(el.get('rail-vfx-dot')!.hidden, true, 'wb.reloadRig clears stale VFX dot after save');
  assert.equal(el.get('rail-tweak-dot')!.hidden, true, 'wb.reloadRig clears stale tweak dot after save');
  assert.equal(el.get('outfit')!.value, nextOutfit, 'saved outfit stays selected');
  assert.equal(el.get('wb-tweak-outline-toggle')!.getAttribute('aria-pressed'), 'false', 'outline toggle synced after save');
});

test('W16 QC2-1: vSend and tSend catch rejections, surface real error, and lock while in flight', async () => {
  const shibaRig = loadRig(SHIBA_RIG_PATH);
  const harness = await runStudio({
    rig: shibaRig,
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane', locale: 'en-US', theme: 'dark' },
    innerWidth: 760,
    onRequest: (method) => {
      if (method === 'ui/message') {
        return { error: { code: -32000, message: 'chat channel down' } };
      }
      return undefined;
    },
  });
  const el = harness.elements;

  // Test vSend rejection handling and in-flight lock.
  el.get('rail-vfx')!.dispatch('click');
  el.get('wb-vfx-grid')!.children[0]!.dispatch('click');
  const vSend = el.get('wb-vfx-send')!;
  vSend.dispatch('click');
  assert.equal(vSend.disabled, true, 'vSend disabled while request is in flight');
  vSend.dispatch('click');
  await harness.flush();
  assert.equal(vSend.disabled, false, 'vSend re-enabled in finally after rejection');
  assert.equal(requestParams(harness, 'ui/message').length, 1, 'in-flight lock suppresses duplicate vSend');
  assert.match(el.get('status')!.textContent, /chat channel down/, 'vSend error surfaces in status');

  // Test tSend rejection handling and in-flight lock.
  el.get('rail-tweak')!.dispatch('click');
  const tSend = el.get('wb-tweak-send')!;
  tSend.dispatch('click');
  assert.equal(tSend.disabled, true, 'tSend disabled while request is in flight');
  tSend.dispatch('click');
  await harness.flush();
  assert.equal(tSend.disabled, false, 'tSend re-enabled in finally after rejection');
  assert.equal(requestParams(harness, 'ui/message').length, 2, 'in-flight lock suppresses duplicate tSend');
  assert.match(el.get('status')!.textContent, /chat channel down/, 'tSend error surfaces in status');
});

test('W16 QC2-3: loadHubTemplates fetches in parallel and retries after transient failure', async () => {
  const starterRig = loadRig(SIDE_CHIBI_RIG_PATH);
  const parallelHarness = await runStudio({
    rig: starterRig,
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'global', locale: 'en-US', theme: 'dark' },
    innerWidth: 1200,
    holdRequest: (method, params) => method === 'tools/call' && params.name === 'pxs_read_rig',
  });
  const parallelCalls = requestParams(parallelHarness, 'tools/call').filter((p) => p.name === 'pxs_read_rig').length;
  assert.ok(parallelCalls >= 2, `parallel loadHubTemplates dispatches multiple template fetches while held (got ${parallelCalls})`);

  let attempts = 0;
  let shouldFail = true;
  const retryHarness = await runStudio({
    rig: starterRig,
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'global', locale: 'en-US', theme: 'dark' },
    innerWidth: 1200,
    onRequest: (method, params) => {
      if (method === 'tools/call' && params.name === 'pxs_read_rig') {
        attempts += 1;
        if (shouldFail) return { error: { code: -32000, message: 'transient' } };
        return { result: { content: [{ type: 'text', text: 'ok' }], structuredContent: { rig: starterRig } } };
      }
      return undefined;
    },
  });
  const afterFailAttempts = attempts;
  assert.ok(afterFailAttempts >= 2, 'initial global entry attempts starter template fetches');
  shouldFail = false;
  retryHarness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { displayMode: 'aux_pane' } });
  await retryHarness.flush();
  retryHarness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { displayMode: 'global' } });
  await retryHarness.flush();
  assert.ok(attempts > afterFailAttempts, 'failed template fetches retry when re-entering global mode');
});

test('W16 QC2-4: pointercancel and non-primary button guards plus clearRig resets overlay state', async () => {
  const shibaRig = loadRig(SHIBA_RIG_PATH);
  let returnEmptyRig = false;
  const harness = await runStudio({
    rig: shibaRig,
    builtinRigs: [{ id: 'shiba', label: 'Shiba' }, { id: 'bad', label: 'Bad' }],
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane', locale: 'en-US', theme: 'dark' },
    innerWidth: 760,
    onRequest: (method, params) => {
      if (returnEmptyRig && method === 'tools/call' && params.name === 'pxs_read_rig') {
        return { result: { content: [{ type: 'text', text: 'ok' }], structuredContent: { rig: { schemaVersion: 'pxs-rig-character/1', actions: {} } } } };
      }
      return undefined;
    },
  });
  const el = harness.elements;
  const canvas = el.get('canvas')!;
  el.get('rail-tweak')!.dispatch('click');

  // Non-primary button (right click) must not start dragging.
  canvas.dispatch('pointerdown', { button: 2, clientX: 20, clientY: 20 });
  assert.equal(canvas.getAttribute('data-dragging'), 'false', 'right-click does not enter dragging state');

  // Primary button starts dragging, window pointercancel cleans it up.
  canvas.dispatch('pointerdown', { button: 0, clientX: 20, clientY: 20 });
  assert.equal(canvas.getAttribute('data-dragging'), 'true', 'primary pointerdown enters dragging state');
  harness.dispatchWindow('pointercancel', {});
  assert.equal(canvas.getAttribute('data-dragging'), 'false', 'window pointercancel clears dragging state');

  // Open export modal, then select a rig with empty actions so clearRig runs and resets exportOpen.
  el.get('rail-export')!.dispatch('click');
  assert.equal(el.get('export-modal')!.hidden, false, 'export modal opened');
  assert.equal(el.get('rail-export')!.getAttribute('aria-pressed'), 'true');
  returnEmptyRig = true;
  el.get('rig-switcher-btn')!.dispatch('click');
  const buttons = el.get('rig-switcher-menu')!.children.filter((c) => c.tagName === 'BUTTON');
  assert.ok(buttons.length >= 2, 'switcher menu lists both rig buttons');
  buttons[buttons.length - 1]!.dispatch('click');
  await harness.flush();
  assert.equal(el.get('export-modal')!.hidden, true, 'clearRig closes export modal on load error');
  assert.equal(el.get('rail-export')!.getAttribute('aria-pressed'), 'false', 'clearRig clears rail-export aria-pressed');
});

test('PR135 BUG-01: clearRig disables Play mode, hides HUD, clears transform, and stops Play RAF', async () => {
  const starterRig = loadRig(SIDE_CHIBI_RIG_PATH);
  let returnEmptyRig = false;
  const harness = await runStudio({
    rig: starterRig,
    builtinRigs: [{ id: 'side_chibi_64_mvp', label: 'Side Chibi 64' }, { id: 'bad', label: 'Bad' }],
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane', locale: 'en-US', theme: 'dark' },
    innerWidth: 760,
    onRequest: (method, params) => {
      if (returnEmptyRig && method === 'tools/call' && params.name === 'pxs_read_rig') {
        return { result: { content: [{ type: 'text', text: 'ok' }], structuredContent: { rig: { schemaVersion: 'pxs-rig-character/1', actions: {} } } } };
      }
      return undefined;
    },
  });
  const el = harness.elements;
  const stage = el.get('stage')!;
  const canvas = el.get('canvas')!;
  const hud = stage.children.find((c) => c.className === 'wb-p');
  assert.ok(hud, 'Play HUD container mounted in stage');
  assert.equal(hud.hidden, false, 'Play HUD visible for rig with actions');
  const toggleBtn = hud.children.find((c) => c.className.includes('wb-pt'));
  assert.ok(toggleBtn, 'Play toggle button present');

  harness.dispatchKey('p');
  assert.equal(stage.getAttribute('data-play'), 'true', 'Play mode enabled');
  assert.equal(toggleBtn.getAttribute('aria-pressed'), 'true', 'Play toggle aria-pressed true');

  harness.dispatchKey('d');
  harness.flushRaf(3);
  assert.match(canvas.style.transform || '', /^translate3d\(-?[1-9]\d*px,/, 'Play movement applies non-zero transform');
  assert.ok(harness.rafPending() >= 1, 'Play RAF loop active before clearRig');

  returnEmptyRig = true;
  el.get('rig-switcher-btn')!.dispatch('click');
  const buttons = el.get('rig-switcher-menu')!.children.filter((c) => c.tagName === 'BUTTON');
  assert.ok(buttons.length >= 2, 'switcher menu lists both rig buttons');
  buttons[buttons.length - 1]!.dispatch('click');
  await harness.flush();

  assert.equal(stage.getAttribute('data-play'), 'false', 'clearRig clears stage data-play');
  assert.equal(hud.hidden, true, 'clearRig hides Play HUD for empty-actions rig');
  assert.equal(toggleBtn.getAttribute('aria-pressed'), 'false', 'clearRig clears Play toggle aria-pressed');
  assert.equal(canvas.style.transform, '', 'clearRig resets canvas transform');
  harness.flushRaf(2);
  assert.equal(harness.rafPending(), 0, 'clearRig stops Play RAF loop from rescheduling');
});

test('PR135 BUG-02: play controller ignores Ctrl+<key> shortcuts while keeping bare Control Guard', () => {
  const mkNode = (tag: string) => new StubElement(tag);
  const doc = { createElement: (tag: string) => mkNode(tag) } as unknown as Document;
  const stage = mkNode('div');
  const rigWrap = mkNode('div');
  const makeAction = (id: string) => ({ id, frameDurationMs: 100, loop: true });
  const rig = {
    schemaVersion: 'pxs-rig-character/1',
    cell: 64,
    actions: {
      idle: makeAction('idle'),
      walk: makeAction('walk'),
      attack: makeAction('attack'),
      roll: makeAction('roll'),
      jump: makeAction('jump'),
      guard: makeAction('guard'),
    },
  } as unknown as RigBundle;
  const player = {
    actionName: 'idle',
    playing: true,
    flipped: false,
    directionKey: 'E',
    selectAction(id: string) { player.actionName = id; },
    play() { player.playing = true; },
    setFlip(next: boolean) { player.flipped = next; },
    selectDirection(dir: string) { player.directionKey = dir; },
  };

  const origRaf = globalThis.requestAnimationFrame;
  const origCancelRaf = globalThis.cancelAnimationFrame;
  let rafId = 1;
  const rafQueue = new Map<number, FrameRequestCallback>();
  globalThis.requestAnimationFrame = (cb: FrameRequestCallback) => {
    const id = rafId++;
    rafQueue.set(id, cb);
    return id;
  };
  globalThis.cancelAnimationFrame = (id: number) => {
    rafQueue.delete(id);
  };
  const stepRaf = (ts: number) => {
    const entries = [...rafQueue.entries()];
    rafQueue.clear();
    for (const [, cb] of entries) cb(ts);
  };

  try {
    const ctrl = createPlayController({
      doc,
      stage: stage as unknown as HTMLElement,
      rigWrap: rigWrap as unknown as HTMLElement,
      getPlayer: () => player as unknown as ReturnType<Parameters<typeof createPlayController>[0]['getPlayer']>,
      getRig: () => rig,
      isChinese: () => false,
      isBlocked: () => false,
      onSyncActionUi: () => {},
    });

    ctrl.setEnabled(true, true);
    assert.equal(ctrl.enabled, true);

    const ctrlChords: Array<{ key: string; code: string; ctrlKey: boolean }> = [
      { key: 's', code: 'KeyS', ctrlKey: true },
      { key: 'c', code: 'KeyC', ctrlKey: true },
      { key: 'd', code: 'KeyD', ctrlKey: true },
      { key: 'a', code: 'KeyA', ctrlKey: true },
      { key: 'h', code: 'KeyH', ctrlKey: true },
      { key: 'l', code: 'KeyL', ctrlKey: true },
      { key: 'w', code: 'KeyW', ctrlKey: true },
      { key: 'j', code: 'KeyJ', ctrlKey: true },
      { key: 'k', code: 'KeyK', ctrlKey: true },
      { key: ' ', code: 'Space', ctrlKey: true },
      { key: 'p', code: 'KeyP', ctrlKey: true },
    ];
    for (const chord of ctrlChords) {
      let prevented = false;
      const handled = ctrl.handleKeydown({ ...chord, preventDefault: () => { prevented = true; } });
      assert.equal(handled, false, `Ctrl+${chord.code} must pass through`);
      assert.equal(prevented, false, `Ctrl+${chord.code} must not call preventDefault`);
    }
    assert.equal(ctrl.enabled, true, 'Ctrl+P must not toggle Play mode');

    let ts = 16;
    const bareControls: Array<{ key: string; code?: string; ctrlKey: boolean }> = [
      { key: 'Control', code: 'ControlLeft', ctrlKey: true },
      { key: 'Control', code: 'ControlRight', ctrlKey: true },
      { key: 'Control', ctrlKey: true },
    ];
    for (const ev of bareControls) {
      let prevented = false;
      const handled = ctrl.handleKeydown({ ...ev, preventDefault: () => { prevented = true; } });
      assert.equal(handled, true, `${ev.code || ev.key} must activate Guard`);
      assert.equal(prevented, true, `${ev.code || ev.key} must call preventDefault`);
      stepRaf(ts += 16);
      assert.equal(player.actionName, 'guard', `${ev.code || ev.key} switches player to guard`);
      ctrl.handleKeyup(ev);
      stepRaf(ts += 16);
      assert.equal(player.actionName, 'idle', `${ev.code || ev.key} keyup releases guard back to idle`);
    }

    let plainCPrevented = false;
    assert.equal(
      ctrl.handleKeydown({ key: 'c', code: 'KeyC', ctrlKey: false, preventDefault: () => { plainCPrevented = true; } }),
      true,
      'plain KeyC still activates Guard',
    );
    assert.equal(plainCPrevented, true);
    stepRaf(ts += 16);
    assert.equal(player.actionName, 'guard');
    ctrl.handleKeyup({ key: 'c', code: 'KeyC' });
    stepRaf(ts += 16);
    assert.equal(player.actionName, 'idle');

    let togglePrevented = false;
    assert.equal(
      ctrl.handleKeydown({ key: 'p', code: 'KeyP', ctrlKey: false, preventDefault: () => { togglePrevented = true; } }),
      true,
      'plain p still toggles Play mode off',
    );
    assert.equal(togglePrevented, true);
    assert.equal(ctrl.enabled, false);

    ctrl.stop();
  } finally {
    globalThis.requestAnimationFrame = origRaf;
    globalThis.cancelAnimationFrame = origCancelRaf;
  }
});

test('W16 BUG-01: aux_pane playback resumes after global round-trip and preserves user pause', async () => {
  const starterRig = loadRig(SIDE_CHIBI_RIG_PATH);
  const harness = await runStudio({
    rig: starterRig,
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane', locale: 'en-US', theme: 'dark' },
    innerWidth: 760,
  });
  const el = harness.elements;
  const playBtn = el.get('play')!;

  // Case A: playing -> global -> repeated updateChatAvailability in global -> aux_pane resumes.
  harness.flushRaf(1);
  assert.equal(harness.rafPending(), 1, 'initial aux_pane playback schedules one RAF');
  assert.equal(playBtn.textContent, 'Pause');

  harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { displayMode: 'global' } });
  await harness.flush();
  assert.equal(el.get('app')!.getAttribute('data-mode'), 'global');
  assert.equal(playBtn.textContent, 'Play', 'play button reflects paused state in global');
  // Drain one RAF tick: player tick does not reschedule while paused, leaving only the Hub loop.
  harness.flushRaf(1);
  assert.equal(harness.rafPending(), 1, 'entering global pauses player loop leaving only Hub loop');

  // Repeated host-context update while already in global must not overwrite resumeOnAuxPane.
  harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { displayMode: 'global', theme: 'light' } });
  await harness.flush();
  assert.equal(playBtn.textContent, 'Play', 'play button stays Play while in global');
  harness.flushRaf(1);
  assert.equal(harness.rafPending(), 1, 'player remains paused while in global');

  harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { displayMode: 'aux_pane', theme: 'dark' } });
  await harness.flush();
  assert.equal(el.get('app')!.getAttribute('data-mode'), 'aux_pane');
  assert.equal(playBtn.textContent, 'Pause', 'play button syncs back to Pause after resume');
  harness.flushRaf(1);
  assert.equal(harness.rafPending(), 1, 'returning to aux_pane resumes playback that was playing before global');

  // Case B: user-initiated pause stays paused across aux_pane -> global -> aux_pane.
  playBtn.dispatch('click');
  assert.equal(playBtn.textContent, 'Play');
  harness.flushRaf(1);
  assert.equal(harness.rafPending(), 0, 'manual pause stops playback');

  harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { displayMode: 'global' } });
  await harness.flush();
  harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { displayMode: 'global', theme: 'light' } });
  await harness.flush();
  harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { displayMode: 'aux_pane', theme: 'dark' } });
  await harness.flush();
  assert.equal(playBtn.textContent, 'Play', 'play button stays Play when user paused before entering global');
  harness.flushRaf(1);
  assert.equal(harness.rafPending(), 0, 'user-initiated pause remains paused after global round-trip');
});

test('W16 BUG-02: Tweak Reset clears all tweaked gear items and rail-tweak-dot on multi-weapon rig', async () => {
  const shibaRig = loadRig(SHIBA_RIG_PATH);
  const harness = await runStudio({
    rig: shibaRig,
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane', locale: 'en-US', theme: 'dark' },
    innerWidth: 760,
  });
  const el = harness.elements;
  el.get('rail-tweak')!.dispatch('click');
  const gearSel = el.get('wb-tweak-gear')!;
  const dxIn = el.get('wb-tweak-dx')!;
  const dyIn = el.get('wb-tweak-dy')!;
  const tweakDot = el.get('rail-tweak-dot')!;
  const jsonEl = el.get('wb-tweak-json')!;

  gearSel.value = 'mini_pack';
  gearSel.dispatch('change');
  dxIn.value = '3';
  dxIn.dispatch('input');
  const packDelta = JSON.parse(jsonEl.textContent) as { gear?: string; dx?: number };
  assert.equal(packDelta.gear, 'mini_pack');
  assert.equal(packDelta.dx, 3, 'mini_pack dx tweak recorded');

  gearSel.value = 'spirit_bell';
  gearSel.dispatch('change');
  dyIn.value = '-2';
  dyIn.dispatch('input');
  const bellDelta = JSON.parse(jsonEl.textContent) as { gear?: string; dy?: number };
  assert.equal(bellDelta.gear, 'spirit_bell');
  assert.equal(bellDelta.dy, -2, 'spirit_bell dy tweak recorded');
  assert.equal(tweakDot.hidden, false, 'rail-tweak-dot visible when tweaks are dirty');

  // Switch back to mini_pack so Reset runs while only mini_pack is selected.
  gearSel.value = 'mini_pack';
  gearSel.dispatch('change');
  assert.equal(dxIn.value, '3', 'mini_pack tweak preserved when switching target');

  el.get('wb-tweak-reset')!.dispatch('click');
  assert.equal(tweakDot.hidden, true, 'Reset clears rail-tweak-dot even with multiple tweaked gears');
  assert.equal(dxIn.value, '0', 'mini_pack dx input resets to 0');
  const afterPackReset = JSON.parse(jsonEl.textContent) as { dx?: number; dy?: number };
  assert.equal(afterPackReset.dx, undefined, 'mini_pack dx cleared in delta JSON');

  gearSel.value = 'spirit_bell';
  gearSel.dispatch('change');
  assert.equal(dyIn.value, '0', 'spirit_bell dy input also resets to 0');
  const afterBellReset = JSON.parse(jsonEl.textContent) as { dx?: number; dy?: number };
  assert.equal(afterBellReset.dy, undefined, 'spirit_bell dy cleared in delta JSON');
  assert.equal(tweakDot.hidden, true, 'rail-tweak-dot remains hidden after switching to spirit_bell');
});

test('W17 T2 studio aux_pane direct save: built-in read-only, workspace save with expectedSha256, and CONFLICT reload', async () => {
  const shibaRig = loadRig(SHIBA_RIG_PATH);
  const sha1 = '1'.repeat(64);
  const sha2 = '2'.repeat(64);
  const saveCalls: Array<Record<string, unknown>> = [];
  let conflictOnce = true;

  // Built-in rig: Save button visible in drawer but disabled with read-only hint.
  const builtinHarness = await runStudio({
    rig: shibaRig,
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane', locale: 'en-US', theme: 'dark' },
    innerWidth: 760,
  });
  builtinHarness.elements.get('rail-tweak')!.dispatch('click');
  const bSave = builtinHarness.elements.get('wb-tweak-save')!;
  assert.equal(bSave.hidden, false, 'Save button shown when onSaveOverrides is wired');
  assert.equal(bSave.disabled, true, 'built-in rig disables Save button');
  assert.match(builtinHarness.elements.get('wb-tweak-send-hint')!.textContent, /read-only/i);

  // Workspace path rig: reads sha256, sends expectedSha256, handles CONFLICT -> reload -> saves cleanly.
  const wsHarness = await runStudio({
    rig: shibaRig,
    source: { kind: 'path', id: 'quad_pet_64_shiba', path: 'rigs/shiba.pxsrig' },
    builtinRigs: [],
    workspaceRigs: [{ id: 'quad_pet_64_shiba', path: 'rigs/shiba.pxsrig', label: 'Shiba' }],
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane', locale: 'en-US', theme: 'dark' },
    innerWidth: 760,
    onRequest(method, params) {
      if (method !== 'tools/call') return undefined;
      if (params.name === 'pxs_read_rig') {
        return {
          result: {
            content: [{ type: 'text', text: 'ok' }],
            structuredContent: {
              id: 'quad_pet_64_shiba',
              schemaVersion: 'pxs-rig-character/1',
              bytes: 100,
              sha256: conflictOnce ? sha1 : sha2,
              source: { kind: 'path', id: 'quad_pet_64_shiba', path: 'rigs/shiba.pxsrig' },
              rig: shibaRig,
            },
          },
        };
      }
      if (params.name === 'pxs_save_rig_overrides') {
        const args = (params.arguments || {}) as Record<string, unknown>;
        saveCalls.push(args);
        if (conflictOnce) {
          return {
            result: {
              isError: true,
              content: [{ type: 'text', text: 'ERROR CONFLICT: rig file changed on disk' }],
              structuredContent: { error: { code: 'CONFLICT', message: 'rig file changed on disk', currentSha256: sha2 } },
            },
          };
        }
        return {
          result: {
            content: [{ type: 'text', text: 'Saved' }],
            structuredContent: {
              ok: true,
              target: 'rig',
              path: 'rigs/shiba.pxsrig',
              sha256: '3'.repeat(64),
              bytes: 120,
              slotOverrides: args.overrides,
            },
          },
        };
      }
      return undefined;
    },
  });

  const el = wsHarness.elements;
  el.get('rail-tweak')!.dispatch('click');
  const saveBtn = el.get('wb-tweak-save')!;
  assert.equal(saveBtn.disabled, false, 'workspace rig enables Save');
  el.get('wb-tweak-dx')!.value = '4';
  el.get('wb-tweak-dx')!.dispatch('input');
  saveBtn.dispatch('click');
  await wsHarness.flush();

  assert.equal(saveCalls.length, 1);
  assert.equal(saveCalls[0]!.target, 'rig');
  assert.equal(saveCalls[0]!.path, 'rigs/shiba.pxsrig');
  assert.equal(saveCalls[0]!.expectedSha256, sha1);
  const sentOv = saveCalls[0]!.overrides as { schemaVersion: string; items?: Record<string, { all?: { offset?: { x?: number } } }> };
  assert.equal(sentOv.schemaVersion, 'pxs-slot-overrides/1');
  assert.equal(sentOv.items?.mini_pack?.all?.offset?.x, 4);
  assert.equal(el.get('save-conflict')!.hidden, false, 'CONFLICT displays conflict banner');

  // Reload clears conflict and picks up sha2.
  conflictOnce = false;
  el.get('save-conflict-reload')!.dispatch('click');
  await wsHarness.flush();
  assert.equal(el.get('save-conflict')!.hidden, true, 'Reload hides conflict banner');

  el.get('wb-tweak-dx')!.value = '2';
  el.get('wb-tweak-dx')!.dispatch('input');
  saveBtn.dispatch('click');
  await wsHarness.flush();

  assert.equal(saveCalls.length, 2);
  assert.equal(saveCalls[1]!.expectedSha256, sha2, 'second save uses reloaded sha256');
  assert.equal(el.get('save-conflict')!.hidden, true);
  assert.equal(el.get('hub-toast')!.textContent, 'Saved overrides');
});

test('W17 T2 file-viewer saves slotOverrides + named defaultOutfit, protects R2-1 Base body, and recovers on conflict', async () => {
  const rig = loadRig(SIDE_CHIBI_RIG_PATH);
  let diskText = JSON.stringify(rig);
  const writes: Array<Record<string, unknown>> = [];
  const file = { name: 'hero.pxsrig', resourceUri: 'antigravity-file://uuid/hero.pxsrig' };

  const harness = await runFileViewer({
    rig,
    file,
    hostContext: { locale: 'en-US', theme: 'dark', 'com.google.antigravity/resources': { write: true } },
    onRequest(method, params) {
      if (method === 'resources/read') {
        return {
          result: {
            contents: [{ uri: file.resourceUri, mimeType: 'application/octet-stream', blob: base64OfText(diskText) }],
          },
        };
      }
      if (method === 'com.google.antigravity/resources/write') {
        writes.push(params);
        diskText = String(params.text);
        return { result: {} };
      }
      return undefined;
    },
  });
  const el = harness.elements;

  // Save VFX binding while previewing Base body: defaultOutfit must stay unchanged (R2-1).
  const outfitSel = el.get('outfit')!;
  outfitSel.value = 'base';
  outfitSel.dispatch('change');
  el.get('rail-vfx')!.dispatch('click');
  const firstVfx = el.get('wb-vfx-grid')!.children[0];
  assert.ok(firstVfx, 'expected VFX card in drawer');
  firstVfx!.dispatch('click');
  assert.equal(el.get('wb-vfx-save')!.disabled, false, 'writable file-viewer enables VFX Save');
  el.get('wb-vfx-save')!.dispatch('click');
  await harness.flush();

  assert.equal(writes.length, 1);
  const afterBaseSave = JSON.parse(String(writes[0]!.text)) as { defaultOutfit?: string; slotOverrides?: { vfx?: Record<string, Array<{ vfxId: string }>> } };
  assert.equal(afterBaseSave.defaultOutfit, rig.defaultOutfit, 'R2-1: Base body preview must never overwrite defaultOutfit');
  assert.equal(afterBaseSave.slotOverrides?.vfx?.idle?.[0]?.vfxId, firstVfx!.getAttribute('data-wb-vfx-id'));

  // Switch to a named outfit, simulate tweak save on disk, and verify conflict banner + Reload File recovery.
  const altOutfit = Object.keys(rig.outfits || {}).find((id) => id !== rig.defaultOutfit);
  if (altOutfit) {
    outfitSel.value = altOutfit;
    outfitSel.dispatch('change');
  }
  const externalRig = JSON.parse(diskText) as Record<string, unknown>;
  externalRig.note = 'external';
  diskText = JSON.stringify(externalRig);

  el.get('wb-vfx-save')!.dispatch('click');
  await harness.flush();
  assert.equal(writes.length, 1, 'conflict must abort write');
  assert.equal(el.get('conflict-banner')!.hidden, false, 'conflict banner shown on disk change');

  el.get('reload-file')!.dispatch('click');
  await harness.flush();
  assert.equal(el.get('conflict-banner')!.hidden, true, 'Reload File clears conflict banner');

  if (altOutfit) {
    outfitSel.value = altOutfit;
    outfitSel.dispatch('change');
  }
  el.get('rail-vfx')!.dispatch('click');
  const vfxCardAfterReload = el.get('wb-vfx-grid')!.children[0];
  assert.ok(vfxCardAfterReload);
  vfxCardAfterReload!.dispatch('click');
  el.get('wb-vfx-save')!.dispatch('click');
  await harness.flush();
  assert.equal(writes.length, 2, 'save succeeds after Reload File');
  const afterReloadSave = JSON.parse(String(writes[1]!.text)) as { defaultOutfit?: string; note?: string; slotOverrides?: { vfx?: Record<string, unknown> } };
  assert.equal(afterReloadSave.note, 'external', 'reloaded disk fields preserved');
  assert.ok(afterReloadSave.slotOverrides?.vfx, 'slotOverrides written after reload');
  if (altOutfit) {
    assert.equal(afterReloadSave.defaultOutfit, altOutfit, 'named outfit selection persisted alongside slotOverrides');
  }
});

test('L3 QC: player renders persisted rig.slotOverrides (slots, items, vfx) with transient precedence and reloadRig preserves equipped gear/VFX', async () => {
  const baseRig = loadRig(STUDIO_PILOT_RIG_PATH);
  const actionId = Object.keys(baseRig.actions || {})[0]!;
  const vfxBank = JSON.parse(readFileSync(VFX_BANK_PATH, 'utf8')) as VfxBank;
  const vfxId = Object.keys(vfxBank.assets || {})[0]!;
  const weaponId = Object.keys(baseRig.weapons || {})[0]!;
  const hatId = Object.keys(baseRig.hats || {})[0]!;
  assert.ok(actionId && vfxId && weaponId && hatId);

  const baselinePlan = buildFramePlan(baseRig, {
    actionName: actionId,
    showWeapon: true,
    showHeadgear: true,
    showVfx: true,
    vfxBank,
    weaponId,
    hatId,
  });
  const baseGearLayers = baselinePlan.frames[0]!.layers.filter((l) => l.kind === 'gear');
  assert.equal(baseGearLayers.length, 2);
  const baseInspect = computeInspectPoints(baseRig, { actionName: actionId, showWeapon: true, showHeadgear: true, weaponId, hatId });
  const baseWeaponPt = baseInspect.find((p) => p.id === baseRig.weapons![weaponId]!.socket)!;

  const ovRig: RigBundle = {
    ...baseRig,
    slotOverrides: {
      schemaVersion: 'pxs-slot-overrides/1',
      slots: { weapon_float: { all: { offset: { x: 4, y: -2 }, layer: 'back' } } },
      items: { [weaponId]: { all: { offset: { x: 3, y: 1 }, layer: 'front' } } },
      vfx: { [actionId]: [{ vfxId, layer: 'front', triggerFrame: 0, anchor: 'center', offset: { x: 5, y: -3 } }] },
    },
  };
  const ovPlan = buildFramePlan(ovRig, {
    actionName: actionId,
    showWeapon: true,
    showHeadgear: true,
    showVfx: true,
    vfxBank,
    weaponId,
    hatId,
  });
  const ovWeaponLayer = ovPlan.frames[0]!.layers.find((l) => l.kind === 'gear' && l.x === (baseGearLayers[0]!.x ?? 0) + 7);
  assert.ok(ovWeaponLayer, 'slot + item offsets must sum (4 + 3 = 7)');
  assert.equal(ovWeaponLayer!.y, (baseGearLayers[0]!.y ?? 0) - 1, 'slot + item y offsets must sum (-2 + 1 = -1)');
  assert.equal(ovWeaponLayer!.z, 'front', 'item.all.layer overrides slot.all.layer');
  const ovVfxLayers = ovPlan.frames[0]!.layers.filter((l) => l.kind === 'vfx');
  assert.equal(ovVfxLayers.length, 1, 'persisted slotOverrides.vfx[actionId] renders when showVfx is true');
  assert.equal(ovVfxLayers[0]!.z, 'front');
  const ovInspect = computeInspectPoints(ovRig, { actionName: actionId, showWeapon: true, showHeadgear: true, weaponId, hatId });
  const ovWeaponPt = ovInspect.find((p) => p.id === baseRig.weapons![weaponId]!.socket)!;
  assert.equal(ovWeaponPt.x, baseWeaponPt.x + 7, 'inspect crosshair stays aligned with persisted gear offset');
  assert.equal(ovWeaponPt.y, baseWeaponPt.y - 1);
  assert.equal(ovWeaponPt.layer, 'front');

  // Transient gearTweaks and vfxOverlay take precedence over persisted slotOverrides.
  const transientPlan = buildFramePlan(ovRig, {
    actionName: actionId,
    showWeapon: true,
    showHeadgear: true,
    showVfx: true,
    vfxBank,
    weaponId,
    hatId,
    gearTweaks: { [weaponId]: { dx: 2, dy: 3, layer: 'back' } },
    vfxOverlay: { vfxId, socket: 'center', layer: 'back', triggerFrame: 0, dx: 0, dy: 0 },
  });
  const trWeapon = transientPlan.frames[0]!.layers.find((l) => l.kind === 'gear' && l.x === (baseGearLayers[0]!.x ?? 0) + 9);
  assert.ok(trWeapon, 'transient tweak dx adds on top of persisted offset');
  assert.equal(trWeapon!.y, (baseGearLayers[0]!.y ?? 0) + 2);
  assert.equal(trWeapon!.z, 'back', 'transient tweak layer overrides persisted layer');
  const trVfxLayers = transientPlan.frames[0]!.layers.filter((l) => l.kind === 'vfx');
  assert.equal(trVfxLayers.length, 1, 'transient vfxOverlay replaces same persisted vfxId without duplicating');
  assert.equal(trVfxLayers[0]!.z, 'back');

  // File-viewer save triggers reloadRig: equipped weapon, headgear, and VFX visibility must be preserved.
  const file = { name: 'studio.pxsrig', resourceUri: 'antigravity-file://uuid/studio.pxsrig' };
  let diskText = JSON.stringify(baseRig);
  const harness = await runFileViewer({
    rig: baseRig,
    file,
    hostContext: { locale: 'en-US', theme: 'dark', 'com.google.antigravity/resources': { write: true } },
    onRequest(method, params) {
      if (method === 'resources/read') return { result: fileContentsResult(file.resourceUri, diskText) };
      if (method === 'com.google.antigravity/resources/write') { diskText = String(params.text); return { result: {} }; }
      return undefined;
    },
  });
  const el = harness.elements;
  const wSel = el.get('weapon-select')!;
  wSel.value = weaponId;
  wSel.dispatch('change');
  const hSel = el.get('headgear-select')!;
  hSel.value = hatId;
  hSel.dispatch('change');
  const vfxBtn = el.get('vfx-toggle')!;
  if (!vfxBtn.hidden) vfxBtn.dispatch('click');
  const wasVfxOn = vfxBtn.getAttribute('aria-pressed') === 'true';

  el.get('rail-tweak')!.dispatch('click');
  el.get('wb-tweak-dx-plus')!.dispatch('click');
  el.get('wb-tweak-save')!.dispatch('click');
  await harness.flush();

  assert.equal(el.get('weapon-select')!.value, weaponId, 'reloadRig preserves equipped weaponId');
  assert.equal(el.get('headgear-select')!.value, hatId, 'reloadRig preserves equipped hatId');
  if (!vfxBtn.hidden && wasVfxOn) {
    assert.equal(el.get('vfx-toggle')!.getAttribute('aria-pressed'), 'true', 'reloadRig preserves showVfx');
  }
});

test('W17 transparent GIF export toggle, preview RAF lifecycle, alpha backdrop, and GIF89a download in studio & file-viewer', async () => {
  const rig = loadRig(SIDE_CHIBI_RIG_PATH);
  let returnEmptyRig = false;
  const runChecks = async (harness: Harness, label: string, testClearRig: boolean) => {
    const el = harness.elements;
    const fmtPng = el.get('export-fmt-png')!;
    const fmtGif = el.get('export-fmt-gif')!;
    const stage = el.get('export-stage')!;
    const meta = el.get('export-meta')!;
    const dl = el.get('export-download')!;

    // Open export modal in default PNG mode.
    el.get('rail-export')!.dispatch('click');
    assert.equal(el.get('export-modal')!.hidden, false, `${label}: export modal open`);
    assert.equal(fmtPng.getAttribute('aria-pressed'), 'true', `${label}: default PNG selected`);
    assert.equal(fmtGif.getAttribute('aria-pressed'), 'false', `${label}: GIF unselected`);
    assert.match(meta.textContent, /@ 2×$/, `${label}: PNG meta format`);

    // Pause background rig player so we can isolate GIF preview RAF count cleanly.
    el.get('play')!.dispatch('click');
    harness.flushRaf(1);
    const baseRaf = harness.rafPending();

    // Switch to GIF mode -> alpha backdrop, preview RAF starts, meta shows delay ms.
    fmtGif.dispatch('click');
    assert.equal(fmtGif.getAttribute('aria-pressed'), 'true', `${label}: GIF pressed`);
    assert.equal(fmtPng.getAttribute('aria-pressed'), 'false', `${label}: PNG unpressed`);
    assert.equal(stage.getAttribute('data-backdrop'), 'alpha', `${label}: alpha checkerboard backdrop in GIF mode`);
    assert.match(meta.textContent, /@ 2× · \d+ms$/, `${label}: GIF meta shows scale and delay`);
    assert.ok(harness.rafPending() > baseRaf, `${label}: GIF preview schedules RAF`);

    // Scale 1x / 2x / 4x update GIF dimensions & keep download working.
    el.get('export-scale-1')!.dispatch('click');
    assert.match(meta.textContent, /@ 1× · \d+ms$/, `${label}: GIF 1x meta`);
    dl.dispatch('click');
    assert.equal(harness.downloads.length, 1, `${label}: GIF download emits anchor click`);
    const entry = harness.downloads[0]!;
    assert.ok(entry.download.endsWith('-1x.gif'), `${label}: filename ends with -1x.gif (got ${entry.download})`);
    assert.ok(entry.href.startsWith('data:image/gif;base64,'), `${label}: data URL mime is image/gif`);
    const raw = Buffer.from(entry.href.slice('data:image/gif;base64,'.length), 'base64');
    assert.equal(raw.subarray(0, 6).toString('ascii'), 'GIF89a', `${label}: GIF89a header`);
    assert.equal(raw[raw.length - 1], 0x3b, `${label}: GIF trailer`);
    assert.ok(raw.includes(Buffer.from('NETSCAPE2.0', 'ascii')), `${label}: NETSCAPE2.0 extension present`);

    el.get('export-scale-4')!.dispatch('click');
    assert.match(meta.textContent, /@ 4× · \d+ms$/, `${label}: GIF 4x meta`);

    // Switch back to PNG stops GIF preview RAF and restores stage backdrop.
    fmtPng.dispatch('click');
    assert.equal(harness.rafPending(), baseRaf, `${label}: switching to PNG stops GIF preview RAF`);
    assert.notEqual(stage.getAttribute('data-backdrop'), 'alpha', `${label}: PNG restores non-alpha backdrop`);

    // Re-enter GIF mode, close with Escape -> RAF stops (flush single-shot sizeRaf in file-viewer).
    const expCanvas = el.get('export-canvas')!;
    fmtGif.dispatch('click');
    assert.ok(harness.rafPending() > baseRaf, `${label}: GIF preview RAF restarts`);
    harness.dispatchKey('Escape');
    assert.equal(el.get('export-modal')!.hidden, true, `${label}: Escape closes modal`);
    const drawsAfterEsc = expCanvas.draws.length;
    harness.flushRaf(2);
    assert.equal(harness.rafPending(), baseRaf, `${label}: Escape stops GIF preview RAF`);
    assert.equal(expCanvas.draws.length, drawsAfterEsc, `${label}: Escape stops GIF preview draws`);

    // Re-open (stays in GIF mode) and close via close button -> RAF stops.
    el.get('rail-export')!.dispatch('click');
    assert.ok(harness.rafPending() > baseRaf, `${label}: re-open GIF starts RAF`);
    el.get('export-close')!.dispatch('click');
    const drawsAfterClose = expCanvas.draws.length;
    harness.flushRaf(2);
    assert.equal(harness.rafPending(), baseRaf, `${label}: close button stops GIF preview RAF`);
    assert.equal(expCanvas.draws.length, drawsAfterClose, `${label}: close button stops GIF preview draws`);

    if (testClearRig) {
      el.get('rail-export')!.dispatch('click');
      assert.ok(harness.rafPending() > baseRaf, `${label}: GIF RAF active before clearRig`);
      returnEmptyRig = true;
      el.get('rig-switcher-btn')!.dispatch('click');
      const buttons = el.get('rig-switcher-menu')!.children.filter((c) => c.tagName === 'BUTTON');
      buttons[buttons.length - 1]!.dispatch('click');
      await harness.flush();
      assert.equal(el.get('export-modal')!.hidden, true, `${label}: clearRig closes modal`);
      const drawsAfterClear = expCanvas.draws.length;
      harness.flushRaf(2);
      assert.equal(harness.rafPending(), baseRaf, `${label}: clearRig stops GIF preview RAF`);
      assert.equal(expCanvas.draws.length, drawsAfterClear, `${label}: clearRig stops GIF preview draws`);
    }
  };

  const fv = await runFileViewer({ rig, hostContext: { locale: 'en-US', theme: 'dark' }, innerWidth: 720 });
  await runChecks(fv, 'file-viewer', false);

  const st = await runStudio({
    rig,
    builtinRigs: [{ id: 'side_chibi_64_mvp', label: 'Side Chibi' }, { id: 'bad', label: 'Bad' }],
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane', locale: 'en-US', theme: 'dark' },
    innerWidth: 760,
    onRequest: (method, params) => {
      if (returnEmptyRig && method === 'tools/call' && params.name === 'pxs_read_rig') {
        return { result: { content: [{ type: 'text', text: 'ok' }], structuredContent: { rig: { schemaVersion: 'pxs-rig-character/1', actions: {} } } } };
      }
      return undefined;
    },
  });
  await runChecks(st, 'studio', true);
});

function extractInlineScriptBodiesFromHtml(html: string): string[] {
  const bodies: string[] = [];
  for (const match of html.matchAll(/<script(\b[^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = match[1] ?? '';
    if (/\bsrc\s*=/i.test(attrs)) continue;
    bodies.push(match[2] ?? '');
  }
  return bodies;
}

function extractInlinedVfxBankJson(html: string, label: string): VfxBank {
  const marker = '{"schemaVersion":"vfx-bank/1","assets":{';
  const start = html.indexOf(marker);
  assert.notEqual(start, -1, `${label}: expected inlined vfx-bank/1 marker`);
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < html.length; i++) {
    const ch = html[i]!;
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return JSON.parse(html.slice(start, i + 1)) as VfxBank;
      }
    }
  }
  assert.fail(`${label}: unterminated inlined VFX bank JSON`);
}

test('studio.html keeps at least 8 KiB budget headroom under MAX_UI_HTML_BYTES', async () => {
  const views = await loadViews();
  const studioBytes = Buffer.byteLength(views.studio, 'utf8');
  const limit = 250 * 1024 - 8 * 1024;
  assert.ok(
    studioBytes <= limit,
    `studio.html (${studioBytes} B) must stay <= ${limit} B (>= 8 KiB headroom under 256000 B)`,
  );
});

test('inlined VFX bank in file-viewer.html and MCP loadBuiltinVfxBank are pixel- and LUT-equivalent to canonical vfx-bank.json', async () => {
  const canonical = JSON.parse(readFileSync(VFX_BANK_PATH, 'utf8')) as VfxBank;
  const canonicalIds = Object.keys(canonical.assets || {}).sort();
  assert.equal(canonicalIds.length, 19, 'canonical vfx-bank.json should contain 19 assets');
  const luts = ['original', 'ember', 'frost', 'forest'] as const;
  const views = await loadViews();
  assert.ok(!views.studio.includes('"vfx-bank/1"'), 'studio.html must not inline vfx-bank/1');
  assert.ok(!views.studio.includes('__PXS_VFX_BANK__'), 'studio.html must not contain __PXS_VFX_BANK__');

  const mcpVfx = loadBuiltinVfxBank(REPO_ROOT);
  assert.equal(mcpVfx.ok, true, 'loadBuiltinVfxBank must succeed');
  if (!mcpVfx.ok) return;

  for (const [inlined, label] of [
    [extractInlinedVfxBankJson(views.fileViewer, 'file-viewer.html'), 'file-viewer.html'],
    [mcpVfx.vfxBank as VfxBank, 'MCP loadBuiltinVfxBank'],
  ] as const) {
    assert.equal(inlined.schemaVersion, 'vfx-bank/1', `${label}: schemaVersion preserved`);
    const inlinedIds = Object.keys(inlined.assets || {}).sort();
    assert.deepEqual(inlinedIds, canonicalIds, `${label}: all 19 canonical VFX assets present`);

    for (const id of canonicalIds) {
      const expectedAsset = canonical.assets![id]!;
      const actualAsset = inlined.assets![id]!;
      for (const lut of luts) {
        const expectedCanvas = createMemoryCanvasFactory();
        const actualCanvas = createMemoryCanvasFactory();
        const expected = decodeVfxAsset(expectedAsset, lut, expectedCanvas.factory);
        const actual = decodeVfxAsset(actualAsset, lut, actualCanvas.factory);
        assert.equal(actual.frameCount, expected.frameCount, `${label} ${id}/${lut}: frameCount`);
        assert.equal(actual.frameDuration, expected.frameDuration, `${label} ${id}/${lut}: frameDuration`);
        assert.equal(actual.loop, expected.loop, `${label} ${id}/${lut}: loop`);
        assert.equal(actual.cell, expected.cell, `${label} ${id}/${lut}: cell`);
        assert.equal(actualCanvas.canvases.length, expectedCanvas.canvases.length, `${label} ${id}/${lut}: rendered frame count`);
        for (let f = 0; f < expectedCanvas.canvases.length; f++) {
          assert.deepEqual(
            actualCanvas.canvases[f]!.imageData!.data,
            expectedCanvas.canvases[f]!.imageData!.data,
            `${label} ${id}/${lut} frame ${f}: RGBA pixel data mismatch`,
          );
        }
      }
    }
  }
});

test('dual-pipeline hub data specs, modular playtest launch, back-to-hub return, and pipeline details row', async () => {
  assert.equal(PIPELINE_SPECS.length, 2);
  assert.equal(MODULAR_RECIPE_SPECS.length, 2);
  assert.equal(STARTER_DIRECTION_GROUPS.length, 3);
  assert.equal(STARTER_TEMPLATE_SPECS.length, 9);
  for (const spec of STARTER_TEMPLATE_SPECS) {
    assert.ok(!spec.cliCommand.includes('--profile'), `${spec.id} cliCommand must not use --profile`);
    assert.equal(
      spec.cliCommand,
      `npx -y @pxs-gen/cli rig starter --id ${spec.id} --out public/rigs/${spec.id} --with-vfx`,
    );
  }

  const sideRig = loadRig(SIDE_CHIBI_RIG_PATH);
  const starterSpecs = buildDetailsSpecs({ rig: sideRig, source: { kind: 'builtin', id: 'side_chibi_64_mvp' }, locale: 'en-US' });
  const modularSpecs = buildDetailsSpecs({ rig: sideRig, source: { kind: 'builtin', id: 'modular:base_female' }, locale: 'en-US' });
  assert.equal(starterSpecs.find((s) => s.key === 'pipeline')?.value, 'PXS-Rig (AIGC-Native / Starter)');
  assert.equal(modularSpecs.find((s) => s.key === 'pipeline')?.value, 'Zero-AIGC Modular 64×64');

  const harness = await runStudio({
    rig: sideRig,
    innerWidth: 1200,
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'global', theme: 'dark', locale: 'en-US' },
    workspaceRigs: [],
    builtinRigs: [{ id: 'side_chibi_64_mvp', label: 'Side Chibi 64', default: true }],
  });
  await harness.flush();
  const { elements } = harness;
  assert.equal(elements.get('app')!.getAttribute('data-mode'), 'global');
  assert.equal(elements.get('back-to-hub')!.hidden, true);
  assert.equal(elements.get('hub-modular-grid')!.children.length, 2);

  const femaleCard = findAllInTree(
    elements.get('hub-modular-grid')!,
    (el) => el.getAttribute('data-modular-id') === 'modular:base_female',
  )[0]!;
  femaleCard.dispatch('click');
  assert.equal(elements.get('tmpl-modal')!.hidden, false);
  assert.equal(elements.get('tmpl-modal-badge')!.textContent, 'Zero-AIGC Modular 64');
  assert.equal(elements.get('tmpl-open-wb')!.textContent, 'Playtest in Workbench');

  elements.get('tmpl-open-wb')!.dispatch('click');
  await harness.flush();
  assert.equal(elements.get('tmpl-modal')!.hidden, true);
  assert.equal(elements.get('app')!.getAttribute('data-mode'), 'aux_pane');
  assert.equal(elements.get('back-to-hub')!.hidden, false);
  assert.equal(elements.get('stage')!.getAttribute('data-play'), 'true');
  assert.equal(elements.get('switcher-label')!.textContent, 'Base Female');

  elements.get('details-toggle')!.dispatch('click');
  assert.equal(specValue(harness, 'pipeline'), 'Zero-AIGC Modular 64×64');
  harness.dispatchKey('Escape');
  await harness.flush();

  elements.get('back-to-hub')!.dispatch('click');
  await harness.flush();
  assert.equal(elements.get('app')!.getAttribute('data-mode'), 'global');
  assert.equal(elements.get('hub')!.hidden, false);
  assert.equal(elements.get('back-to-hub')!.hidden, true);
  assert.equal(elements.get('stage')!.getAttribute('data-play'), 'false');

  // QC-01: host displayMode change while playtesting from Global Hub stops Play Mode.
  femaleCard.dispatch('click');
  elements.get('tmpl-open-wb')!.dispatch('click');
  await harness.flush();
  assert.equal(elements.get('stage')!.getAttribute('data-play'), 'true');
  harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { displayMode: 'aux_pane' } });
  await harness.flush();
  assert.equal(elements.get('back-to-hub')!.hidden, true);
  assert.equal(elements.get('stage')!.getAttribute('data-play'), 'false');
});

test('Global Hub heroic_256_pilot lives in dir4 group, downscales cleanly in card & modal, and opens in Workbench Play Mode', async () => {
  const heroic256Rig = loadRig(HEROIC_256_RIG_PATH);
  const harness = await runStudio({
    rig: heroic256Rig,
    innerWidth: 1200,
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'global', theme: 'dark', locale: 'en-US' },
    workspaceRigs: [],
    builtinRigs: [{ id: 'heroic_256_pilot', label: 'Heroic 256' }],
    onRequest(method, params) {
      if (method === 'tools/call' && params.name === 'pxs_read_rig' && asRecord(params.arguments).rigId === 'heroic_256_pilot') {
        return {
          result: {
            content: [{ type: 'text', text: 'ok' }],
            structuredContent: {
              rig: heroic256Rig,
              source: { kind: 'builtin', id: 'heroic_256_pilot', label: 'Heroic 256' },
            },
          },
        };
      }
      return undefined;
    },
  });
  await harness.flush();
  const { elements } = harness;

  const dir4Group = elements.get('hub-tmpl-grid')!.children.find((el) => el.getAttribute('data-template-group') === 'dir4')!;
  assert.ok(dir4Group, 'dir4 group container must exist');
  const h256Card = findAllInTree(dir4Group, (el) => el.getAttribute('data-template-id') === 'heroic_256_pilot')[0]!;
  assert.ok(h256Card, 'heroic_256_pilot card must live inside dir4 group');

  const cardCanvas = findAllInTree(h256Card, (el) => el.tagName === 'CANVAS')[0]! as unknown as { width: number; height: number };
  assert.equal(cardCanvas.width, 84, '256x256 card canvas fits 96x84 target box at 84x84');
  assert.equal(cardCanvas.height, 84, '256x256 card canvas fits 96x84 target box at 84x84');

  h256Card.dispatch('click');
  await harness.flush();
  assert.equal(elements.get('tmpl-modal')!.hidden, false);
  assert.match(elements.get('tmpl-modal-caps')!.textContent, /256×296/);
  assert.match(elements.get('tmpl-modal-cli')!.textContent, /rig starter --id heroic_256_pilot --out public\/rigs\/heroic_256_pilot --with-vfx/);
  const modalCanvas = elements.get('tmpl-modal-canvas')! as unknown as { width: number; height: number };
  assert.equal(modalCanvas.width, 140, '256x256 modal canvas fits 160x140 target box at 140x140');
  assert.equal(modalCanvas.height, 140, '256x256 modal canvas fits 160x140 target box at 140x140');

  elements.get('tmpl-open-wb')!.dispatch('click');
  await harness.flush();
  assert.equal(elements.get('app')!.getAttribute('data-mode'), 'aux_pane');
  assert.equal(elements.get('back-to-hub')!.hidden, false);
  assert.equal(elements.get('stage')!.getAttribute('data-play'), 'true');
});

test('L3 QC-02/QC-03: Hub playtest resists focusPath override and cancels stale load on back-to-hub', async () => {
  const starterRig = loadRig(SIDE_CHIBI_RIG_PATH);
  const harness = await runStudio({
    rig: starterRig,
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'global', theme: 'dark', locale: 'en-US' },
    innerWidth: 1200,
    workspaceRigs: [{ id: 'ws_hero', path: 'rigs/ws_hero.pxsrig', label: 'WS Hero' }],
    holdRequest: (method, params) => method === 'tools/call' && params.name === 'pxs_read_rig' && Boolean(params.arguments && asRecord(params.arguments).rigId === 'modular:base_female'),
    onRequest: (method, params) => {
      if (method === 'tools/call' && params.name === 'pxs_read_rig') {
        const args = asRecord(params.arguments);
        if (args.includeVfxBank === true) {
          return { result: { content: [{ type: 'text', text: 'ok' }], structuredContent: { schemaVersion: 'vfx-bank/1', assetCount: 19, bytes: 0, vfxBank: JSON.parse(readFileSync(VFX_BANK_PATH, 'utf8')) } } };
        }
        const id = typeof args.rigId === 'string' ? args.rigId : 'ws_hero';
        return { result: { content: [{ type: 'text', text: 'ok' }], structuredContent: { rig: { ...starterRig, id }, source: { kind: args.path ? 'path' : 'builtin', id } } } };
      }
      return undefined;
    },
  });
  await harness.flush();
  const { elements } = harness;
  harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/tool-input', params: { arguments: { path: 'rigs/ws_hero.pxsrig' } } });
  const femaleCard = findAllInTree(elements.get('hub-modular-grid')!, (el) => el.getAttribute('data-modular-id') === 'modular:base_female')[0]!;
  femaleCard.dispatch('click');
  elements.get('tmpl-open-wb')!.dispatch('click');
  await harness.flush();
  assert.equal(elements.get('app')!.getAttribute('data-mode'), 'aux_pane');
  assert.equal(elements.get('switcher-label')!.textContent, 'Base Female', 'QC-03: focusPath must not override Hub playtest selection');

  // QC-02: clicking back-to-hub invalidates the held modular loadRig response.
  const held = findHeldRequest(harness, 'tools/call', (p) => p.name === 'pxs_read_rig' && asRecord(p.arguments).rigId === 'modular:base_female');
  elements.get('back-to-hub')!.dispatch('click');
  await harness.flush();
  deliverRpcResult(harness, held.id, { content: [{ type: 'text', text: 'ok' }], structuredContent: { rig: { ...starterRig, id: 'modular:base_female' }, source: { kind: 'builtin', id: 'modular:base_female' } } });
  await harness.flush();
  assert.equal(elements.get('app')!.getAttribute('data-mode'), 'global');
  assert.equal(elements.get('stage')!.getAttribute('data-play'), 'false');
});

test('all 5 built UI views expose every referenced UI/PXSStudioUI/PXSPlayer symbol on both globals', async () => {
  const views = await loadViews();
  const builtViews: Array<[string, string]> = [
    ['studio.html', views.studio],
    ['file-viewer.html', views.fileViewer],
    ['preview-card.html', views.previewCard],
    ['cli-studio.html', readFileSync(join(REPO_ROOT, 'packages', 'studio', 'dist', 'cli-studio.html'), 'utf8')],
    ['standalone-template.html', readFileSync(join(REPO_ROOT, 'packages', 'studio', 'dist', 'standalone-template.html'), 'utf8')],
  ];
  const refPattern = /\b(?:UI|PXSStudioUI|PXSPlayer)\.([A-Za-z_$][A-Za-z0-9_$]*)\b/g;

  for (const [name, builtHtml] of builtViews) {
    const sourceHtml = readFileSync(join(REPO_ROOT, 'packages', 'studio', 'ui', name), 'utf8');
    const referenced = new Set<string>();
    for (const body of extractInlineScriptBodiesFromHtml(sourceHtml)) {
      for (const match of body.matchAll(refPattern)) {
        referenced.add(match[1]!);
      }
    }
    assert.ok(referenced.size > 0, `${name}: expected at least one UI global reference`);

    const bundledScript = extractInlineScriptBodiesFromHtml(builtHtml).find(
      (body) => body.includes('PXSStudioUI') && body.includes('PXSPlayer'),
    );
    assert.ok(bundledScript, `${name}: bundled UI script not found in built HTML`);

    const ctx = vm.createContext({});
    vm.runInContext(bundledScript, ctx);
    for (const prop of [...referenced].sort()) {
      assert.equal(
        vm.runInContext(`PXSStudioUI[${JSON.stringify(prop)}] !== undefined`, ctx),
        true,
        `${name}: PXSStudioUI.${prop} must be defined`,
      );
      assert.equal(
        vm.runInContext(`PXSPlayer[${JSON.stringify(prop)}] !== undefined`, ctx),
        true,
        `${name}: PXSPlayer.${prop} must be defined`,
      );
    }
  }
});

test('direction mirror derivation, authored override precedence, and XOR orthogonality with manual Flip', () => {
  const studioPilot = loadRig(STUDIO_PILOT_RIG_PATH);
  const studioIso8 = loadRig(join(REPO_ROOT, 'packages', 'pipeline', 'rigs', 'studio_64_iso8', 'rig.json'));
  assert.deepEqual(directionKeys(studioPilot.actions!.walk), ['S', 'E', 'N', 'W']);
  assert.deepEqual(directionKeys(studioIso8.actions!.walk), ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW']);
  assert.equal(directionMirrorSource(studioPilot.actions!.walk, 'W'), 'E');
  assert.equal(directionMirrorSource(studioPilot.actions!.walk, 'E'), null);
  assert.equal(directionMirrorSource(studioIso8.actions!.walk, 'SW'), 'SE');
  assert.equal(directionMirrorSource(studioIso8.actions!.walk, 'NW'), 'NE');

  const wView = resolveView(studioPilot, 'walk', 'W');
  assert.ok(wView);
  assert.equal(wView.directionKey, 'W');
  assert.equal(wView.mirrored, true);
  assert.equal(wView.mirrorSource, 'E');
  const wPlan = buildFramePlan(studioPilot, { actionName: 'walk', directionName: 'W' });
  assert.equal(wPlan.directionMirrored, true);

  // Explicit authored W overrides mirror derivation.
  const authored = JSON.parse(JSON.stringify(studioPilot)) as RigBundle;
  authored.actions!.walk!.directions!.W = JSON.parse(JSON.stringify(authored.actions!.walk!.directions!.E));
  assert.equal(directionMirrorSource(authored.actions!.walk, 'W'), null);
  const authoredW = resolveView(authored, 'walk', 'W');
  assert.equal(authoredW?.mirrored, false);
  assert.equal(authoredW?.mirrorSource, null);

  // Strip-less authored entries are omitted from directionKeys when unmirrorable.
  const stripless = {
    directions: {
      S: authored.actions!.walk!.directions!.S,
      W: {},
    },
  };
  assert.deepEqual(directionKeys(stripless), ['S']);

  // RigPlayer XOR orthogonality: directionMirrored !== flipped.
  const { factory } = createMemoryCanvasFactory();
  const displayCanvas = new StubElement('canvas');
  const player = new RigPlayer(displayCanvas as unknown as CanvasLike, { createCanvas: factory });
  player.setRig(studioIso8, { actionName: 'walk', directionName: 'E' });
  assert.equal(player.directionMirrored, false);
  assert.equal(player.flipped, false);
  assert.equal(player.effectiveFlipped, false);

  displayCanvas.ops.length = 0;
  player.selectDirection('SW');
  assert.equal(player.directionKey, 'SW');
  assert.equal(player.directionMirrored, true);
  assert.equal(player.flipped, false);
  assert.equal(player.effectiveFlipped, true);
  assert.ok(displayCanvas.ops.includes('scale:-1,1'), 'SW draw must flip horizontally via effectiveFlipped');

  // Manual Flip (F) on mirrored SW un-flips output while preserving directionMirrored and flipped independently.
  displayCanvas.ops.length = 0;
  player.setFlip(true);
  assert.equal(player.directionMirrored, true);
  assert.equal(player.flipped, true);
  assert.equal(player.effectiveFlipped, false);
  assert.equal(displayCanvas.ops.includes('scale:-1,1'), false, 'mirrored + manual flip cancels via XOR');

  // Export strip uses effectiveFlipped.
  const stubFactory: CanvasFactory = (w, h) => {
    const el = new StubElement('canvas');
    el.width = w;
    el.height = h;
    return el as unknown as CanvasLike;
  };
  const exportPlayer = new RigPlayer(displayCanvas as unknown as CanvasLike, { createCanvas: stubFactory });
  exportPlayer.setRig(studioIso8, { actionName: 'walk', directionName: 'SW' });
  exportPlayer.setFlip(false);
  const exported = exportPlayer.exportSpriteStrip(1) as unknown as StubElement;
  assert.ok(exported.ops.includes('scale:-1,1'), 'exportSpriteStrip mirrors SW when manual flip is false');
  exportPlayer.setFlip(true);
  const exportedXor = exportPlayer.exportSpriteStrip(1) as unknown as StubElement;
  assert.equal(exportedXor.ops.includes('scale:-1,1'), false, 'exportSpriteStrip cancels flip via XOR when manual flip is true');

  // preserveElapsed keeps stride phase across turns and wraps safely.
  player.setFlip(false);
  player.seekFrame(2, true);
  const beforeElapsed = player.elapsed;
  player.selectDirection('NW', { preserveElapsed: true });
  assert.equal(player.directionKey, 'NW');
  assert.equal(player.elapsed, beforeElapsed);
  assert.equal(player.currentFrameIndex(), 2);
});

test('Play Mode supports 4-dir topdown4, 8-dir iso8 with diagonal grace, walk-only frame-0 pause, and 1D side-scroller regression', () => {
  const mkDoc = () => ({
    createElement(tag: string) {
      return new StubElement(tag);
    },
  }) as unknown as Document;

  const origRaf = globalThis.requestAnimationFrame;
  const origCancelRaf = globalThis.cancelAnimationFrame;
  let rafId = 1;
  const rafQueue = new Map<number, FrameRequestCallback>();
  globalThis.requestAnimationFrame = (cb: FrameRequestCallback) => {
    const id = rafId++;
    rafQueue.set(id, cb);
    return id;
  };
  globalThis.cancelAnimationFrame = (id: number) => { rafQueue.delete(id); };
  const stepRaf = (ts: number) => {
    const entries = [...rafQueue.entries()];
    rafQueue.clear();
    for (const [, cb] of entries) cb(ts);
  };

  try {
    // 1. Real 4-dir topdown4 pilot (walk-only, 3 canonical keys S/E/N -> 4 derived with W).
    const pilotRig = loadRig(STUDIO_PILOT_RIG_PATH);
    const pilotStage = new StubElement('div');
    const pilotWrap = new StubElement('div');
    const { factory } = createMemoryCanvasFactory();
    const pilotPlayer = new RigPlayer(new StubElement('canvas') as unknown as CanvasLike, { createCanvas: factory });
    pilotPlayer.setRig(pilotRig, { actionName: 'walk', directionName: 'S' });
    let pilotSyncCount = 0;
    const pilotCtrl = createPlayController({
      doc: mkDoc(),
      stage: pilotStage as unknown as HTMLElement,
      rigWrap: pilotWrap as unknown as HTMLElement,
      getPlayer: () => pilotPlayer,
      getRig: () => pilotRig,
      isChinese: () => false,
      isBlocked: () => false,
      onSyncActionUi: () => { pilotSyncCount++; },
    });
    pilotCtrl.setEnabled(true, true);
    assert.equal(pilotStage.getAttribute('data-play'), 'true');
    assert.equal(pilotStage.getAttribute('data-play-2d'), 'true');
    const pilotHudText = findAllInTree(pilotStage, (el) => el.className === 'wb-pb').map((el) => el.textContent);
    assert.deepEqual(pilotHudText, ['WASD'], '4-dir topdown shows WASD chip');

    // Press A -> switches to mirrored W, moves left, updates compass callback.
    let ts = 16;
    pilotCtrl.handleKeydown({ key: 'a', code: 'KeyA' });
    stepRaf(ts += 16);
    stepRaf(ts += 16);
    assert.equal(pilotPlayer.directionKey, 'W');
    assert.equal(pilotPlayer.directionMirrored, true);
    assert.equal(pilotPlayer.flipped, false, '2D play must not mutate manual flip');
    assert.ok(pilotSyncCount > 0, 'direction change triggers onSyncActionUi to sync compass');
    assert.match(pilotWrap.style.transform, /translate3d\(-/);

    // Release A -> walk-only rig pauses at frame 0 instead of treadmilling.
    pilotCtrl.handleKeyup({ key: 'a', code: 'KeyA' });
    stepRaf(ts += 16);
    assert.equal(pilotPlayer.playing, false, 'walk-only rig pauses on key release');
    assert.equal(pilotPlayer.currentFrameIndex(), 0, 'walk-only rig rests at neutral frame 0');

    // Press W -> moves up (negative Y), faces N, does NOT jump.
    pilotCtrl.handleKeydown({ key: 'w', code: 'KeyW' });
    stepRaf(ts += 16);
    stepRaf(ts += 16);
    assert.equal(pilotPlayer.directionKey, 'N');
    assert.equal(pilotPlayer.playing, true, 'pressing direction key resumes walk animation');
    assert.match(pilotWrap.style.transform, /translate3d\([^,]+,-\d+px,0\)/);
    pilotCtrl.setEnabled(false, true);
    assert.equal(pilotPlayer.playing, true, 'exiting Play Mode resumes inspect playback');
    pilotCtrl.stop();

    // 2. Real 8-dir iso8 rig (S/SE/E/NE/N -> 8 derived with NW/W/SW + diagonal grace).
    const isoRig = loadRig(join(REPO_ROOT, 'packages', 'pipeline', 'rigs', 'studio_64_iso8', 'rig.json'));
    const isoStage = new StubElement('div');
    const isoWrap = new StubElement('div');
    const isoPlayer = new RigPlayer(new StubElement('canvas') as unknown as CanvasLike, { createCanvas: factory });
    isoPlayer.setRig(isoRig, { actionName: 'walk', directionName: 'S' });
    const isoCtrl = createPlayController({
      doc: mkDoc(),
      stage: isoStage as unknown as HTMLElement,
      rigWrap: isoWrap as unknown as HTMLElement,
      getPlayer: () => isoPlayer,
      getRig: () => isoRig,
      isChinese: () => false,
      isBlocked: () => false,
      onSyncActionUi: () => {},
    });
    isoCtrl.setEnabled(true, true);
    isoPlayer.seekFrame(3, true);
    isoCtrl.handleKeydown({ key: 'a', code: 'KeyA' });
    isoCtrl.handleKeydown({ key: 's', code: 'KeyS' });
    stepRaf(ts += 16);
    assert.equal(isoPlayer.directionKey, 'SW');
    assert.equal(isoPlayer.directionMirrored, true);
    assert.equal(isoPlayer.currentFrameIndex(), 3, 'preserveElapsed retains stride frame across direction turn');

    // Release S while holding A briefly -> diagonal grace window holds SW for ~65ms.
    isoCtrl.handleKeyup({ key: 's', code: 'KeyS' });
    stepRaf(ts += 16);
    assert.equal(isoPlayer.directionKey, 'SW', 'diagonal grace holds SW immediately after releasing S');
    for (let i = 0; i < 6; i++) stepRaf(ts += 20);
    assert.equal(isoPlayer.directionKey, 'W', 'after grace expires, transitions cleanly to cardinal W');
    assert.equal(isoPlayer.directionMirrored, true);

    // Reversing to pure E during diagonal grace immediately clears SW instead of walking backwards.
    isoCtrl.handleKeydown({ key: 'a', code: 'KeyA' });
    isoCtrl.handleKeydown({ key: 's', code: 'KeyS' });
    stepRaf(ts += 16);
    assert.equal(isoPlayer.directionKey, 'SW');
    isoCtrl.handleKeyup({ key: 'a', code: 'KeyA' });
    isoCtrl.handleKeyup({ key: 's', code: 'KeyS' });
    isoCtrl.handleKeydown({ key: 'd', code: 'KeyD' });
    stepRaf(ts += 16);
    assert.equal(isoPlayer.directionKey, 'E', 'reversal immediately breaks diagonal grace');

    // K must not trigger jump on a 2D rig even when a jump action exists.
    const isoWithJump = JSON.parse(JSON.stringify(isoRig)) as RigBundle;
    isoWithJump.actions!.jump = JSON.parse(JSON.stringify(isoRig.actions!.walk));
    const jumpPlayer = new RigPlayer(new StubElement('canvas') as unknown as CanvasLike, { createCanvas: factory });
    jumpPlayer.setRig(isoWithJump, { actionName: 'walk', directionName: 'S' });
    const jumpCtrl = createPlayController({
      doc: mkDoc(),
      stage: new StubElement('div') as unknown as HTMLElement,
      rigWrap: new StubElement('div') as unknown as HTMLElement,
      getPlayer: () => jumpPlayer,
      getRig: () => isoWithJump,
      isChinese: () => false,
      isBlocked: () => false,
      onSyncActionUi: () => {},
    });
    jumpCtrl.setEnabled(true, true);
    jumpCtrl.handleKeydown({ key: 'k', code: 'KeyK' });
    stepRaf(ts += 16);
    assert.equal(jumpPlayer.actionName, 'walk', 'K does not jump on 2D top-down/iso8 rig');
    jumpCtrl.stop();
    isoCtrl.stop();

    // 3. 1D side-scroller regression (side_chibi_64_mvp stays 1D A/D).
    const sideRig = loadRig(SIDE_CHIBI_RIG_PATH);
    const sideStage = new StubElement('div');
    const sideWrap = new StubElement('div');
    const sidePlayer = new RigPlayer(new StubElement('canvas') as unknown as CanvasLike, { createCanvas: factory });
    sidePlayer.setRig(sideRig, { actionName: 'idle' });
    const sideCtrl = createPlayController({
      doc: mkDoc(),
      stage: sideStage as unknown as HTMLElement,
      rigWrap: sideWrap as unknown as HTMLElement,
      getPlayer: () => sidePlayer,
      getRig: () => sideRig,
      isChinese: () => false,
      isBlocked: () => false,
      onSyncActionUi: () => {},
    });
    sideCtrl.setEnabled(true, true);
    assert.equal(sideStage.getAttribute('data-play-2d'), 'false');
    const sideHudText = findAllInTree(sideStage, (el) => el.className === 'wb-pb').map((el) => el.textContent);
    assert.equal(sideHudText[0], 'A/D', '1D side-scroller retains A/D chip');
    sideCtrl.handleKeydown({ key: 'w', code: 'KeyW' });
    stepRaf(ts += 16);
    assert.equal(sidePlayer.actionName, 'jump', 'W still jumps in 1D side-scroller');
    sideCtrl.stop();
  } finally {
    globalThis.requestAnimationFrame = origRaf;
    globalThis.cancelAnimationFrame = origCancelRaf;
  }
});

test('Global Hub defaults to Global tab, keeps workspace rigs in second tab from tool-result, filters builtin duplicates, and launches Workbench with Play Mode', async () => {
  const pilotRig = loadRig(STUDIO_PILOT_RIG_PATH);
  const harness = await runStudio({
    rig: pilotRig,
    innerWidth: 1200,
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'global', theme: 'dark', locale: 'en-US' },
    workspaceRigs: [],
    builtinRigs: [{ id: 'studio_64_pilot', label: 'Studio 64 Pilot', default: true }],
  });
  await harness.flush();
  const { elements } = harness;
  assert.equal(elements.get('hub-tabbar')!.hidden, false, 'tab bar visible in global mode');
  assert.equal(elements.get('hub-tab-global')!.getAttribute('aria-selected'), 'true', 'Global tab selected by default');
  assert.equal(elements.get('hub-tab-workspace')!.getAttribute('aria-selected'), 'false', 'Your Project tab inactive by default');
  assert.equal(elements.get('hub-panel-global')!.hidden, false, 'Global panel visible by default');
  assert.equal(elements.get('hub-panel-workspace')!.hidden, true, 'Workspace panel hidden by default');
  assert.equal(elements.get('hub-tab-workspace-count')!.hidden, true, 'count badge hidden when zero project rigs');
  assert.equal(requestParams(harness, 'tools/call').filter((p) => p.name === 'pxs_list_rigs').length, 0, 'global startup never calls pxs_list_rigs');

  harness.deliver({
    jsonrpc: '2.0',
    method: 'ui/notifications/tool-result',
    params: {
      structuredContent: {
        builtinRigs: [{ id: 'studio_64_pilot', label: 'Studio 64 Pilot', default: true }],
        workspaceRigs: [
          { id: 'silver_idol', path: '.pxs-gen/silver_idol/rig.json', schemaVersion: 'pxs-rig-character/1', bytes: 1024 },
          { id: 'studio_64_pilot', path: 'packages/pipeline/rigs/studio_64_pilot/rig.json', schemaVersion: 'pxs-rig-character/1', bytes: 1024 },
        ],
      },
    },
  });
  await harness.flush();
  assert.equal(elements.get('hub-tab-global')!.getAttribute('aria-selected'), 'true', 'tool-result does not hijack away from Global tab');
  assert.equal(elements.get('hub-panel-global')!.hidden, false, 'Global panel remains visible after tool-result');
  assert.equal(elements.get('hub-panel-workspace')!.hidden, true, 'Workspace panel stays hidden until user clicks tab');
  assert.equal(elements.get('hub-tab-workspace-count')!.hidden, false, 'count badge shown when project rigs exist');
  assert.equal(elements.get('hub-tab-workspace-count')!.textContent, '1', 'count excludes packages/pipeline/rigs/* builtin duplicate');
  assert.equal(
    requestParams(harness, 'tools/call').some((p) => p.name === 'pxs_read_rig' && asRecord(p.arguments).path === '.pxs-gen/silver_idol/rig.json'),
    false,
    'workspace rig preview does not eagerly load while on Global tab',
  );

  // Switch to Your Project tab (Tab 2)
  elements.get('hub-tab-workspace')!.dispatch('click');
  await harness.flush();
  assert.equal(elements.get('hub-tab-global')!.getAttribute('aria-selected'), 'false');
  assert.equal(elements.get('hub-tab-workspace')!.getAttribute('aria-selected'), 'true');
  assert.equal(elements.get('hub-panel-global')!.hidden, true);
  assert.equal(elements.get('hub-panel-workspace')!.hidden, false);
  assert.equal(elements.get('hub-workspace-empty')!.hidden, true);
  assert.equal(elements.get('hub-workspace-grid')!.hidden, false);
  const cards = elements.get('hub-workspace-grid')!.children;
  assert.equal(cards.length, 1, 'filters out packages/pipeline/rigs/* builtin duplicate');
  assert.equal(cards[0]!.getAttribute('data-workspace-path'), '.pxs-gen/silver_idol/rig.json');
  assert.ok(
    requestParams(harness, 'tools/call').some((p) => p.name === 'pxs_read_rig' && asRecord(p.arguments).path === '.pxs-gen/silver_idol/rig.json'),
    'switching to Your Project tab lazily loads workspace rig preview',
  );

  // Launch workspace rig in Workbench and return via back-to-hub preserving Tab 2
  cards[0]!.dispatch('click');
  await harness.flush();
  assert.equal(elements.get('app')!.getAttribute('data-mode'), 'aux_pane');
  assert.equal(elements.get('hub-tabbar')!.hidden, true, 'tab bar hidden in aux_pane');
  assert.equal(elements.get('back-to-hub')!.hidden, false);
  assert.equal(elements.get('stage')!.getAttribute('data-play'), 'true');
  assert.equal(elements.get('stage')!.getAttribute('data-play-2d'), 'true');

  elements.get('back-to-hub')!.dispatch('click');
  await harness.flush();
  assert.equal(elements.get('app')!.getAttribute('data-mode'), 'global');
  assert.equal(elements.get('hub-tabbar')!.hidden, false);
  assert.equal(elements.get('hub-tab-workspace')!.getAttribute('aria-selected'), 'true', 'back-to-hub preserves active workspace tab');
  assert.equal(elements.get('hub-panel-workspace')!.hidden, false);

  // Keyboard toggle + bilingual zh-CN labels + fresh displayMode global reset
  elements.get('hub-tab-workspace')!.dispatch('keydown', { key: 'ArrowLeft' });
  await harness.flush();
  assert.equal(elements.get('hub-tab-global')!.getAttribute('aria-selected'), 'true', 'ArrowLeft switches back to Global tab');
  elements.get('hub-tab-global')!.dispatch('keydown', { key: 'ArrowRight' });
  await harness.flush();
  assert.equal(elements.get('hub-tab-workspace')!.getAttribute('aria-selected'), 'true', 'ArrowRight switches to Your Project tab');

  harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { locale: 'zh-CN' } });
  await harness.flush();
  assert.equal(elements.get('hub-tab-global-label')!.textContent, '全局资产');
  assert.equal(elements.get('hub-tab-workspace-label')!.textContent, '当前项目');
  assert.equal(elements.get('hub-tab-workspace')!.getAttribute('aria-selected'), 'true', 'locale change keeps active tab');

  harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { displayMode: 'aux_pane' } });
  await harness.flush();
  harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/host-context-changed', params: { displayMode: 'global' } });
  await harness.flush();
  assert.equal(elements.get('hub-tab-global')!.getAttribute('aria-selected'), 'true', 'entering global displayMode resets to Global tab');
  assert.equal(elements.get('hub-panel-global')!.hidden, false);
  assert.equal(elements.get('hub-panel-workspace')!.hidden, true);
});

test('Global Hub workspace tab lazily scans on first open, shows empty state, and supports manual refresh', async () => {
  let dynamicWorkspaceRigs: { id: string; path: string; schemaVersion: string; bytes: number }[] = [];
  const harness = await runStudio({
    innerWidth: 1200,
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'global', theme: 'dark', locale: 'en-US' },
    onRequest(method, params) {
      if (method === 'tools/call' && params.name === 'pxs_list_rigs') {
        return {
          result: {
            content: [{ type: 'text', text: 'ok' }],
            structuredContent: {
              builtinRigs: [{ id: 'studio_64_pilot', label: 'Studio 64 Pilot', default: true }],
              workspaceRigs: dynamicWorkspaceRigs,
              modularRigs: [],
            },
          },
        };
      }
      return undefined;
    },
  });
  await harness.flush();
  const { elements } = harness;
  const listCalls = () => requestParams(harness, 'tools/call').filter((p) => p.name === 'pxs_list_rigs').length;
  assert.equal(listCalls(), 0, 'Global startup never calls pxs_list_rigs');

  // An unrelated tool-input notification must not prematurely mark workspaceRigs as listed.
  harness.deliver({
    jsonrpc: '2.0',
    method: 'ui/notifications/tool-input',
    params: { arguments: { dir: '.' } },
  });
  await harness.flush();

  elements.get('hub-tab-workspace')!.dispatch('click');
  await harness.flush();
  assert.equal(listCalls(), 1, 'opening Your Project tab lazily triggers pxs_list_rigs once even after tool-input');
  assert.equal(elements.get('hub-workspace-grid')!.hidden, true);
  assert.equal(elements.get('hub-workspace-empty')!.hidden, false, 'empty state shown when no project rigs exist');
  assert.equal(elements.get('hub-tab-workspace-count')!.hidden, true);

  dynamicWorkspaceRigs = [
    { id: 'hero_local', path: '.pxs-gen/hero_local/rig.json', schemaVersion: 'pxs-rig-character/1', bytes: 2048 },
  ];
  elements.get('hub-workspace-refresh')!.dispatch('click');
  await harness.flush();
  assert.equal(listCalls(), 2, 'manual refresh invokes pxs_list_rigs again');
  assert.equal(elements.get('hub-workspace-empty')!.hidden, true);
  assert.equal(elements.get('hub-workspace-grid')!.hidden, false);
  assert.equal(elements.get('hub-workspace-grid')!.children.length, 1);
  assert.equal(elements.get('hub-tab-workspace-count')!.hidden, false);
  assert.equal(elements.get('hub-tab-workspace-count')!.textContent, '1');
});

test('preview-card waits for async tool-input/tool-result after ui/initialize and loads workspace rig once', async () => {
  const workspacePath = '.pxs-gen/silver_idol_armor_2/silver_idol_armor_2.pxsrig';
  const workspaceRig = { ...loadRig(STUDIO_PILOT_RIG_PATH), id: 'silver_idol_armor_2' } as RigBundle;
  const harness = await runPreview({
    deliverToolResult: false,
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'inline', locale: 'en-US' },
    onRequest(method, params) {
      if (method === 'tools/call' && params.name === 'pxs_read_rig') {
        const args = asRecord(params.arguments);
        if (args.path === workspacePath) {
          return {
            result: {
              content: [{ type: 'text', text: 'ok' }],
              structuredContent: {
                rig: workspaceRig,
                source: { kind: 'path', id: 'silver_idol_armor_2', path: workspacePath },
              },
            },
          };
        }
      }
      return undefined;
    },
  });
  const readCallsBefore = () => requestParams(harness, 'tools/call').filter((p) => p.name === 'pxs_read_rig');
  assert.equal(readCallsBefore().length, 0, 'must not fall back to default rig immediately after ui/initialize');

  harness.deliver({
    jsonrpc: '2.0',
    method: 'ui/notifications/tool-input',
    params: { arguments: { path: workspacePath } },
  });
  harness.deliver({
    jsonrpc: '2.0',
    method: 'ui/notifications/tool-result',
    params: { structuredContent: { source: { kind: 'path', id: 'silver_idol_armor_2', path: workspacePath } } },
  });
  await harness.flush();

  const calls = readCallsBefore();
  assert.equal(calls.length, 1, 'matching tool-input and tool-result trigger exactly one pxs_read_rig call');
  assert.deepEqual({ ...asRecord(calls[0]!.arguments) }, { path: workspacePath });
  assert.equal(harness.elements.get('rig-title')!.textContent, 'Silver Idol Armor 2');
  harness.elements.get('code-toggle')!.dispatch('click');
  assert.equal(harness.elements.get('code-path')!.textContent, `./${workspacePath}`);
});

test('preview-card deduplicates leading ./ in tool-input path against resolved tool-result source', async () => {
  const workspacePath = '.pxs-gen/silver_idol_armor_2/silver_idol_armor_2.pxsrig';
  const workspaceRig = { ...loadRig(STUDIO_PILOT_RIG_PATH), id: 'silver_idol_armor_2' } as RigBundle;
  const harness = await runPreview({
    deliverToolResult: false,
    hostContext: { displayMode: 'inline', locale: 'en-US' },
    rig: workspaceRig,
    source: { kind: 'path', id: 'silver_idol_armor_2', path: workspacePath },
  });
  harness.deliver({
    jsonrpc: '2.0',
    method: 'ui/notifications/tool-input',
    params: { arguments: { path: `./${workspacePath}` } },
  });
  harness.deliver({
    jsonrpc: '2.0',
    method: 'ui/notifications/tool-result',
    params: { structuredContent: { source: { kind: 'path', id: 'silver_idol_armor_2', path: workspacePath } } },
  });
  await harness.flush();

  const calls = requestParams(harness, 'tools/call').filter((p) => p.name === 'pxs_read_rig');
  assert.equal(calls.length, 1, 'leading ./ normalization prevents duplicate pxs_read_rig requests');
  assert.equal(harness.elements.get('rig-title')!.textContent, 'Silver Idol Armor 2');
});

test('preview-card late tool-result supersedes in-flight 1200ms default fallback', async () => {
  const workspacePath = '.pxs-gen/silver_idol_armor_2/silver_idol_armor_2.pxsrig';
  const defaultRig = loadRig(SIDE_CHIBI_RIG_PATH);
  const workspaceRig = { ...loadRig(STUDIO_PILOT_RIG_PATH), id: 'silver_idol_armor_2' } as RigBundle;
  const harness = await runPreview({
    deliverToolResult: false,
    hostContext: { displayMode: 'inline', locale: 'en-US' },
    holdRequest(method, params) {
      return method === 'tools/call'
        && params.name === 'pxs_read_rig'
        && asRecord(params.arguments).rigId === 'side_chibi_64_mvp';
    },
    onRequest(method, params) {
      if (method === 'tools/call' && params.name === 'pxs_read_rig' && asRecord(params.arguments).path === workspacePath) {
        return {
          result: {
            content: [{ type: 'text', text: 'ok' }],
            structuredContent: {
              rig: workspaceRig,
              source: { kind: 'path', id: 'silver_idol_armor_2', path: workspacePath },
            },
          },
        };
      }
      return undefined;
    },
  });
  harness.flushTimers();
  await harness.flush();

  const staleReq = harness.posted.find(
    (entry) => entry.message.method === 'tools/call'
      && asRecord(entry.message.params).name === 'pxs_read_rig'
      && asRecord(asRecord(entry.message.params).arguments).rigId === 'side_chibi_64_mvp',
  );
  assert.ok(staleReq, 'fallback timer dispatches default rig request after 1200ms');

  harness.deliver({
    jsonrpc: '2.0',
    method: 'ui/notifications/tool-result',
    params: { structuredContent: { source: { kind: 'path', id: 'silver_idol_armor_2', path: workspacePath } } },
  });
  await harness.flush();
  assert.equal(harness.elements.get('rig-title')!.textContent, 'Silver Idol Armor 2');

  // Resolve the superseded fallback request afterwards and confirm it is ignored.
  harness.deliver({
    jsonrpc: '2.0',
    id: staleReq!.message.id,
    result: {
      content: [{ type: 'text', text: 'ok' }],
      structuredContent: {
        rig: defaultRig,
        source: { kind: 'builtin', id: 'side_chibi_64_mvp' },
      },
    },
  });
  await harness.flush();
  assert.equal(harness.elements.get('rig-title')!.textContent, 'Silver Idol Armor 2');
  harness.elements.get('code-toggle')!.dispatch('click');
  assert.equal(harness.elements.get('code-path')!.textContent, `./${workspacePath}`);
});

test('preview-card surfaces tool-result isError without falling back to default rig and clears stale state', async () => {
  const harness = await runPreview({
    deliverToolResult: false,
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'inline', locale: 'en-US' },
  });
  // First trigger the fallback load so stale rig/source state is populated, then deliver late isError.
  harness.flushTimers(1200);
  await harness.flush();
  assert.equal(harness.elements.get('rig-title')!.textContent, 'Side Chibi 64 Mvp');
  assert.equal(harness.elements.get('use-in-project')!.disabled, false);

  harness.deliver({
    jsonrpc: '2.0',
    method: 'ui/notifications/tool-result',
    params: {
      isError: true,
      content: [{ type: 'text', text: 'ERROR NOT_FOUND: rig file not found' }],
      structuredContent: { error: { code: 'NOT_FOUND', message: 'rig file not found' } },
    },
  });
  harness.flushTimers();
  await harness.flush();

  const status = harness.elements.get('status')!;
  assert.equal(status.classList.contains('error'), true);
  assert.match(status.textContent, /NOT_FOUND|rig file not found/);
  assert.equal(harness.elements.get('rig-title')!.textContent, 'PXS Rig');
  assert.equal(harness.elements.get('motion-group')!.hidden, true);
  assert.equal(harness.elements.get('action-menu')!.hidden, true);
  assert.equal(harness.elements.get('dir-cycle')!.hidden, true);
  assert.equal(harness.elements.get('play')!.textContent, 'Play');
  assert.equal(harness.elements.get('code-path')!.textContent, '');
  assert.equal(harness.elements.get('code-snippet')!.textContent, '');
  assert.equal(harness.elements.get('use-in-project')!.disabled, true);
  assert.equal(harness.elements.get('refine-toggle')!.disabled, true);
  harness.elements.get('code-toggle')!.dispatch('click');
  assert.equal(harness.elements.get('code-snippet')!.textContent, '', 'Get Code must not expose stale rig after isError');
  const canvasDrawsAfterError = harness.elements.get('canvas')!.draws.length;
  harness.elements.get('play')!.dispatch('click');
  harness.elements.get('play')!.dispatch('click');
  assert.equal(harness.elements.get('canvas')!.draws.length, canvasDrawsAfterError, 'clicking play after isError must not redraw stale rig');

  // Fresh card receiving isError directly never triggers the default fallback.
  const fresh = await runPreview({
    deliverToolResult: false,
    hostContext: { displayMode: 'inline', locale: 'en-US' },
  });
  fresh.deliver({
    jsonrpc: '2.0',
    method: 'ui/notifications/tool-result',
    params: {
      isError: true,
      content: [{ type: 'text', text: 'ERROR NOT_FOUND: rig file not found' }],
      structuredContent: { error: { code: 'NOT_FOUND', message: 'rig file not found' } },
    },
  });
  fresh.flushTimers();
  await fresh.flush();
  assert.equal(
    requestParams(fresh, 'tools/call').filter((p) => p.name === 'pxs_read_rig').length,
    0,
    'tool-result isError must not trigger default rig fallback',
  );
});

test('preview-card loads default rig only after 1200ms fallback when no host notifications arrive', async () => {
  const harness = await runPreview({
    deliverToolResult: false,
    hostContext: { displayMode: 'inline', locale: 'en-US' },
  });
  assert.equal(requestParams(harness, 'tools/call').filter((p) => p.name === 'pxs_read_rig').length, 0);
  assert.deepEqual(harness.flushTimers(1199), [], 'fallback must not fire before 1200ms');
  await harness.flush();
  assert.equal(requestParams(harness, 'tools/call').filter((p) => p.name === 'pxs_read_rig').length, 0);

  assert.deepEqual(harness.flushTimers(1200), [1200], 'fallback timer must be scheduled at 1200ms');
  await harness.flush();

  const calls = requestParams(harness, 'tools/call').filter((p) => p.name === 'pxs_read_rig');
  assert.equal(calls.length, 1);
  assert.deepEqual({ ...asRecord(calls[0]!.arguments) }, { rigId: 'side_chibi_64_mvp' });
  assert.equal(harness.elements.get('rig-title')!.textContent, 'Side Chibi 64 Mvp');
});

test('preview-card honors tool-input delivered before ui/initialize resolves', async () => {
  const workspacePath = '.pxs-gen/silver_idol_armor_2/silver_idol_armor_2.pxsrig';
  const workspaceRig = { ...loadRig(STUDIO_PILOT_RIG_PATH), id: 'silver_idol_armor_2' } as RigBundle;
  const views = await loadViews();
  const harness = await runView(views.previewCard, {
    rig: workspaceRig,
    source: { kind: 'path', id: 'silver_idol_armor_2', path: workspacePath },
    holdRequest: (method) => method === 'ui/initialize',
  });
  const initReq = harness.posted.find((entry) => entry.message.method === 'ui/initialize');
  assert.ok(initReq, 'expected ui/initialize request');

  harness.deliver({
    jsonrpc: '2.0',
    method: 'ui/notifications/tool-input',
    params: { arguments: { path: workspacePath } },
  });
  await harness.flush();
  assert.equal(requestParams(harness, 'tools/call').filter((p) => p.name === 'pxs_read_rig').length, 0);

  harness.deliver({
    jsonrpc: '2.0',
    id: initReq!.message.id,
    result: {
      protocolVersion: '2026-01-26',
      hostCapabilities: { message: { text: {} } },
      hostContext: { displayMode: 'inline', locale: 'en-US' },
    },
  });
  await harness.flush();

  const calls = requestParams(harness, 'tools/call').filter((p) => p.name === 'pxs_read_rig');
  assert.equal(calls.length, 1);
  assert.deepEqual({ ...asRecord(calls[0]!.arguments) }, { path: workspacePath });
  assert.equal(harness.elements.get('rig-title')!.textContent, 'Silver Idol Armor 2');
});
