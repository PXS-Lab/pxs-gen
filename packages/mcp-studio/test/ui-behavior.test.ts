import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import {
  advancePlayback,
  buildFramePlan,
  buildIntegrationSnippet,
  computeDrawGeometry,
  computeViewport,
  decodeBase64,
  decodeBase64Text,
  decodeIndices,
  decodeVfxAsset,
  defaultScaleForViewport,
  frameIndexAt,
  MAX_STRIP_PIXELS,
  MAX_VIEWPORT_DIMENSION,
  renderFramePlan,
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
import { buildCodeSnippets, buildRelativeRigPath, createCodeDrawer } from '../src/ui/code-drawer.ts';
import { buildDetailsModel } from '../src/ui/details.ts';
import { buildRefineMessage, createRefineComposer } from '../src/ui/refine.ts';

const REPO_ROOT = resolve(fileURLToPath(new URL('../../../', import.meta.url)));
const BUNDLE_PATH = join(REPO_ROOT, 'scripts', 'pxs-mcp-studio.mjs');
const SIDE_CHIBI_RIG_PATH = join(REPO_ROOT, 'packages', 'workspace', 'rigs', 'side_chibi_64_mvp', 'rig.json');
const COZY_PILOT_RIG_PATH = join(REPO_ROOT, 'packages', 'workspace', 'rigs', 'cozy_48_pilot', 'rig.json');
const STUDIO_PILOT_RIG_PATH = join(REPO_ROOT, 'packages', 'workspace', 'rigs', 'studio_64_pilot', 'rig.json');
const VFX_BANK_PATH = join(REPO_ROOT, 'packages', 'viewer', 'assets', 'vfx-bank.json');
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
  toggle(): void {}
  add(): void {}
  remove(): void {}
  contains(): boolean {
    return false;
  }
}

interface StubContext {
  imageSmoothingEnabled: boolean;
  clearRect: () => void;
  drawImage: (source: StubElement, dx: number, dy: number, dw: number, dh: number) => void;
  createImageData: (width: number, height: number) => ImageData;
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
  className = '';
  type = '';
  dataset: Record<string, string> = {};
  style = { setProperty(): void {} };
  classList = new StubClassList();
  scrollWidth = 360;
  scrollHeight = 240;
  draws: Array<{ source: StubElement; dx: number; dy: number; dw: number; dh: number }> = [];
  ops: string[] = [];
  lastSource: StubElement | null = null;
  imageData: ImageData | null = null;
  private ctx: StubContext | null = null;

  constructor(tag: string, id = '') {
    this.tagName = tag.toUpperCase();
    this.id = id;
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
    this.children.push(child);
    return child;
  }

  replaceChildren(...nodes: StubElement[]): void {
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
  holdRequest?: (method: string, params: Record<string, unknown>) => boolean;
  onRequest?: (method: string, params: Record<string, unknown>) => { result?: unknown; error?: { code: number; message: string } } | undefined;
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
  scriptStartedAt: number;
  deliver: (data: unknown) => void;
  flush: () => Promise<void>;
  flushRaf: (steps?: number) => void;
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
  const elementRe = /<([a-zA-Z0-9]+)([^>]*)\bid="([^"]+)"([^>]*)>/g;
  let elementMatch: RegExpExecArray | null;
  while ((elementMatch = elementRe.exec(html))) {
    const tag = elementMatch[1]!;
    const attrs = `${elementMatch[2] || ''} ${elementMatch[4] || ''}`;
    const id = elementMatch[3]!;
    const element = new StubElement(tag, id);
    if (/\bhidden\b/.test(attrs)) element.hidden = true;
    if (/\bdisabled\b/.test(attrs)) element.disabled = true;
    elements.set(id, element);
  }

  const document = {
    documentElement: new StubElement('html'),
    body: new StubElement('body'),
    getElementById(id: string): StubElement | null {
      return elements.get(id) || null;
    },
    createElement(tag: string): StubElement {
      return new StubElement(tag);
    },
  };

  const posted: Array<{ message: PostedMessage; at: number }> = [];
  const requests: Array<{ method: string; params: Record<string, unknown> }> = [];
  const messageListeners: Array<(event: { data: unknown }) => void> = [];

  function deliver(data: unknown): void {
    for (const listener of messageListeners) listener({ data });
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
        const rig = options.rig || loadRig(SIDE_CHIBI_RIG_PATH);
        return {
          result: {
            content: [{ type: 'text', text: 'ok' }],
            structuredContent: { rig, source: { kind: 'builtin', id: rig.id || 'rig' } },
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
    },
    removeEventListener(): void {},
  };

  const rafQueue: Array<{ id: number; cb: (timestamp: number) => void }> = [];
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
    setTimeout() {
      return timeoutId++;
    },
    clearTimeout() {},
    ResizeObserver: class {
      observe(): void {}
      disconnect(): void {}
    },
    navigator: {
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

  return {
    elements,
    posted,
    requests,
    clipboard,
    scriptStartedAt,
    deliver,
    flush,
    flushRaf,
    rafPending: () => rafQueue.length,
    context,
  };
}

async function runPreview(options: HarnessHostOptions & { rig?: RigBundle } = {}): Promise<Harness> {
  const views = await loadViews();
  const harness = await runView(views.previewCard, {
    rig: loadRig(SIDE_CHIBI_RIG_PATH),
    ...options,
  });
  await harness.flush();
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

test('preview-card renders defaultOutfit frames, sends size-changed, and posts ui/message content arrays', async () => {
  const harness = await runPreview({ hostCapabilities: { message: { text: {} } }, hostContext: { displayMode: 'inline' } });
  const { elements } = harness;
  assert.equal(elements.get('status')!.textContent, 'Live preview');
  const canvas = elements.get('canvas')!;
  assert.ok(canvas.draws.length > 0, 'expected canvas drawImage calls');
  assert.equal(canvas.width, 192);
  assert.equal(canvas.height, 240);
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

  const feedback = elements.get('feedback')!;
  assert.equal(feedback.disabled, false, 'hostCapabilities.message object enables chat feedback');
  feedback.dispatch('click');
  await harness.flush();
  const uiMessages = requestParams(harness, 'ui/message');
  assert.equal(uiMessages.length, 1);
  const payload = uiMessages[0]!;
  assert.equal(payload.role, 'user');
  assert.ok(Array.isArray(payload.content), 'ui/message content must be an array');
  const content = payload.content;
  assert.ok(Array.isArray(content) && content.length === 1);
  const block = asRecord(content[0]);
  assert.equal(block.type, 'text');
  assert.equal(typeof block.text, 'string');
  const messageText = String(block.text);
  assert.match(messageText, /side_chibi_64_mvp/);
  assert.match(messageText, /action=idle/);
  assert.match(messageText, /outfit=adventurer_tunic/);
  assert.equal(elements.get('feedback-status')!.textContent, 'Sent to chat.');
});

test('preview-card surfaces real ui/message failure text instead of faking unavailability', async () => {
  const harness = await runPreview({
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'inline' },
    onRequest(method) {
      if (method === 'ui/message') return { error: { code: -32603, message: 'host rejected message' } };
      return undefined;
    },
  });
  const feedback = harness.elements.get('feedback')!;
  assert.equal(feedback.disabled, false);
  feedback.dispatch('click');
  await harness.flush();
  const statusText = harness.elements.get('feedback-status')!.textContent;
  assert.match(statusText, /host rejected message/);
  assert.notEqual(statusText, 'Chat feedback is unavailable in this view.');
  assert.equal(feedback.disabled, false, 'send failure must not permanently disable feedback');
});

test('preview-card gates chat feedback on hostCapabilities.message object and displayMode', async () => {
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
    const feedback = harness.elements.get('feedback')!;
    assert.equal(feedback.disabled, !entry.enabled, JSON.stringify(entry));
    assert.equal(harness.elements.get('integrate')!.disabled, !entry.enabled, JSON.stringify(entry));
    if (!entry.enabled) {
      assert.equal(harness.elements.get('feedback-status')!.textContent, 'Chat feedback is unavailable in this view.');
    }
  }
});

test('studio renders defaultOutfit frames, gates feedback in aux_pane vs global, and sends array ui/message', async () => {
  const aux = await runStudio({ hostCapabilities: { message: { text: {} } }, hostContext: { displayMode: 'aux_pane' } });
  assert.equal(aux.elements.get('status')!.textContent, 'Live preview');
  const canvas = aux.elements.get('canvas')!;
  assert.ok(canvas.draws.length > 0);
  assertOutfitPixels(canvas.lastSource?.imageData || undefined, 'studio');
  const feedback = aux.elements.get('feedback')!;
  assert.equal(feedback.hidden, false, 'aux_pane with message object shows feedback');
  assert.equal(feedback.disabled, false);
  assert.equal(aux.elements.get('integrate')!.hidden, false, 'aux_pane shows Integrate into project');
  assert.equal(aux.elements.get('integrate')!.disabled, false);
  feedback.dispatch('click');
  await aux.flush();
  const messages = requestParams(aux, 'ui/message');
  assert.equal(messages.length, 1);
  const auxContent = messages[0]!.content;
  assert.ok(Array.isArray(auxContent));
  const auxBlock = asRecord(auxContent[0]);
  assert.equal(auxBlock.type, 'text');
  assert.match(String(auxBlock.text), /outfit=adventurer_tunic/);
  assert.equal(aux.elements.get('feedback-status')!.textContent, 'Sent to chat.');

  const global = await runStudio({ hostCapabilities: { message: { text: {} } }, hostContext: { displayMode: 'global' } });
  assert.equal(global.elements.get('feedback')!.hidden, true);
  assert.equal(global.elements.get('feedback')!.disabled, true);
  assert.equal(global.elements.get('integrate')!.hidden, true);
  assert.equal(global.elements.get('integrate')!.disabled, true);

  const missing = await runStudio({ hostCapabilities: {}, hostContext: { displayMode: 'aux_pane' } });
  assert.equal(missing.elements.get('feedback')!.hidden, true);
  assert.equal(missing.elements.get('integrate')!.hidden, true);
  const falseCap = await runStudio({ hostCapabilities: { message: false }, hostContext: { displayMode: 'aux_pane' } });
  assert.equal(falseCap.elements.get('feedback')!.hidden, true);
  assert.equal(falseCap.elements.get('integrate')!.hidden, true);

  // Studio falls back to tool-result listings and still loads the default rig via pxs_read_rig.
  const init = requestParams(aux, 'ui/initialize')[0]!;
  assert.equal(asRecord(init.appInfo).version, SERVER_VERSION);
  assert.ok(requestParams(aux, 'tools/call').some((params) => params.name === 'pxs_list_rigs'));
  assert.ok(requestParams(aux, 'tools/call').some((params) => params.name === 'pxs_read_rig'));
});

test('file-viewer reads base64 via resources/read, renders defaultOutfit, and gates/writes Save Default Outfit', async () => {
  const file = { name: 'hero.pxsrig', resourceUri: 'antigravity-file://uuid/hero.pxsrig' };
  const harness = await runFileViewer({
    hostContext: { displayMode: 'inline', 'com.google.antigravity/resources': { write: true } },
    file,
  });
  const { elements } = harness;
  assert.equal(elements.get('status')!.textContent, 'Live preview');
  assert.equal(elements.get('file-name')!.textContent, 'hero.pxsrig');
  const canvas = elements.get('canvas')!;
  assert.ok(canvas.draws.length > 0);
  assertOutfitPixels(canvas.lastSource?.imageData || undefined, 'file-viewer');
  assert.equal(elements.get('outfit')!.value, 'adventurer_tunic');
  const reads = requestParams(harness, 'resources/read');
  assert.equal(reads.length, 1);
  assert.equal(reads[0]!.uri, file.resourceUri);
  const save = elements.get('save-outfit')!;
  assert.equal(save.hidden, false, 'Save Default Outfit appears when resources.write is truthy');
  assert.equal(save.disabled, false);
  const init = requestParams(harness, 'ui/initialize')[0]!;
  assert.equal(asRecord(init.appInfo).version, SERVER_VERSION);

  save.dispatch('click');
  await harness.flush();
  const writes = requestParams(harness, 'com.google.antigravity/resources/write');
  assert.equal(writes.length, 1);
  assert.equal(writes[0]!.uri, file.resourceUri);
  const writtenText = writes[0]!.text;
  assert.ok(typeof writtenText === 'string');
  const written = JSON.parse(writtenText) as RigBundle;
  assert.equal(written.schemaVersion, 'pxs-rig-character/1');
  assert.equal(written.defaultOutfit, 'adventurer_tunic');
  assert.equal(elements.get('save-status')!.textContent, 'Saved default outfit: adventurer_tunic');

  // Write-back actually updates defaultOutfit when an outfit is selected explicitly.
  const rigNoDefault = loadRig(SIDE_CHIBI_RIG_PATH);
  delete rigNoDefault.defaultOutfit;
  const writeHarness = await runFileViewer({
    rig: rigNoDefault,
    hostContext: { 'com.google.antigravity/resources': { write: true } },
    file,
  });
  assert.equal(writeHarness.elements.get('status')!.textContent, 'Live preview');
  const outfitSelect = writeHarness.elements.get('outfit')!;
  assert.equal(outfitSelect.value, 'base');
  outfitSelect.value = 'adventurer_tunic';
  outfitSelect.dispatch('change');
  await writeHarness.flush();
  assertOutfitPixels(writeHarness.elements.get('canvas')!.lastSource?.imageData || undefined, 'file-viewer outfit select');
  writeHarness.elements.get('save-outfit')!.dispatch('click');
  await writeHarness.flush();
  const updatedWrites = requestParams(writeHarness, 'com.google.antigravity/resources/write');
  assert.equal(updatedWrites.length, 1);
  const updatedText = updatedWrites[0]!.text;
  assert.ok(typeof updatedText === 'string');
  const updatedRig = JSON.parse(updatedText) as RigBundle;
  assert.equal(updatedRig.defaultOutfit, 'adventurer_tunic');
  assert.equal(writeHarness.elements.get('outfit')!.value, 'adventurer_tunic', 'saved default outfit becomes the resolved outfit');
  assert.match(writeHarness.elements.get('metadata')!.textContent, /Default outfit: adventurer_tunic/);
  assert.match(writeHarness.elements.get('snippet-html')!.textContent, /outfit="adventurer_tunic"/);

  // Capability gating: no write capability hides and disables the save button.
  const gated = await runFileViewer({ hostContext: { displayMode: 'inline' }, file });
  assert.equal(gated.elements.get('save-outfit')!.hidden, true);
  assert.equal(gated.elements.get('save-outfit')!.disabled, true);
  const writeFalse = await runFileViewer({ hostContext: { 'com.google.antigravity/resources': { write: false } }, file });
  assert.equal(writeFalse.elements.get('save-outfit')!.hidden, true);
  assert.equal(writeFalse.elements.get('save-outfit')!.disabled, true);

  // Write failures surface the real host error text.
  const failedWrite = await runFileViewer({
    hostContext: { 'com.google.antigravity/resources': { write: true } },
    file,
    onRequest(method) {
      if (method === 'com.google.antigravity/resources/write') {
        return { error: { code: -32603, message: 'disk is read-only' } };
      }
      return undefined;
    },
  });
  failedWrite.elements.get('save-outfit')!.dispatch('click');
  await failedWrite.flush();
  assert.match(failedWrite.elements.get('save-status')!.textContent, /disk is read-only/);

  // Base64/JSON error handling keeps the real error text and hides the stage.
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
  bad.deliver({
    jsonrpc: '2.0',
    method: 'ui/notifications/tool-result',
    params: { structuredContent: { file: { name: 'fixed.pxsrig', resourceUri: 'antigravity-file://uuid/fixed.pxsrig' } } },
  });
  await bad.flush();
  assert.equal(bad.elements.get('stage')!.hidden, false, 'successful load restores the stage');
  assert.equal(bad.elements.get('error')!.hidden, true);
});

test('file-viewer Save Default Outfit aborts when the file changed on disk', async () => {
  const file = { name: 'hero.pxsrig', resourceUri: 'antigravity-file://uuid/hero.pxsrig' };
  let reads = 0;
  const changedBlob = base64OfText(JSON.stringify({ ...loadRig(SIDE_CHIBI_RIG_PATH), defaultOutfit: 'other_outfit' }));
  const harness = await runFileViewer({
    hostContext: { 'com.google.antigravity/resources': { write: true } },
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
  const save = harness.elements.get('save-outfit')!;
  save.dispatch('click');
  await harness.flush();
  assert.equal(requestParams(harness, 'com.google.antigravity/resources/write').length, 0, 'must not write when the file changed');
  assert.match(harness.elements.get('save-status')!.textContent, /changed on disk/);
  assert.equal(save.disabled, false, 'save button is re-enabled after mismatch abort');
});

test('file-viewer reloads fresh content when the same URI is reopened through a tool-input/tool-result pair and Save then succeeds', async () => {
  const file = { name: 'hero.pxsrig', resourceUri: 'antigravity-file://uuid/hero.pxsrig' };
  const baseRig = loadRig(SIDE_CHIBI_RIG_PATH);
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
  assert.equal(harness.elements.get('status')!.textContent, 'Live preview');
  assert.match(harness.elements.get('metadata')!.textContent, /ID: side_chibi_64_mvp/);
  assert.equal(requestParams(harness, 'resources/read').length, 1);

  blob = base64OfText(JSON.stringify(updatedRig));
  harness.elements.get('save-outfit')!.dispatch('click');
  await harness.flush();
  assert.equal(requestParams(harness, 'com.google.antigravity/resources/write').length, 0, 'stale save must abort');
  assert.match(harness.elements.get('save-status')!.textContent, /changed on disk/);
  assert.equal(requestParams(harness, 'resources/read').length, 2, 'save mismatch re-reads the file before aborting');

  deliverPair();
  await harness.flush();
  assert.equal(requestParams(harness, 'resources/read').length, 3, 'fresh pair must reload the same URI');
  assert.equal(harness.elements.get('status')!.textContent, 'Live preview');
  assert.match(harness.elements.get('metadata')!.textContent, /ID: hero_v2/, 'same-URI reopen must reload fresh content');

  harness.elements.get('save-outfit')!.dispatch('click');
  await harness.flush();
  const writes = requestParams(harness, 'com.google.antigravity/resources/write');
  assert.equal(writes.length, 1, 'save must succeed after the same-URI reopen');
  assert.equal(harness.elements.get('save-status')!.textContent, 'Saved default outfit: adventurer_tunic');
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
  assert.equal(harness.elements.get('status')!.textContent, 'Live preview');
  assert.equal(requestParams(harness, 'resources/read').length, 1);

  const { elements } = harness;
  elements.get('lut')!.value = 'ember';
  elements.get('lut')!.dispatch('change');
  await harness.flush();
  elements.get('scale')!.value = '4';
  elements.get('scale')!.dispatch('change');
  await harness.flush();
  elements.get('timeline')!.children[1]!.dispatch('click');
  await harness.flush();
  assert.equal(elements.get('play')!.textContent, 'Play');
  assert.equal(elements.get('frame-label')!.textContent, 'Frame 2 / 4');
  const drawsBefore = elements.get('canvas')!.draws.length;

  const deliverResult = () => {
    harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { structuredContent: { file } } });
  };
  deliverResult();
  deliverResult();
  await harness.flush();

  assert.equal(requestParams(harness, 'resources/read').length, 1, 'duplicate tool-result must not issue another resources/read');
  assert.equal(elements.get('status')!.textContent, 'Paused on frame 2');
  assert.equal(elements.get('stage')!.hidden, false);
  assert.equal(elements.get('error')!.hidden, true);
  assert.equal(elements.get('lut')!.value, 'ember', 'LUT selection must be retained');
  assert.equal(elements.get('scale')!.value, '4', 'zoom selection must be retained');
  assert.match(elements.get('snippet-html')!.textContent, /palette="ember"/);
  assert.match(elements.get('snippet-html')!.textContent, /scale="4"/);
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
  assert.equal(harness.elements.get('status')!.textContent, 'Live preview');
  assert.match(harness.elements.get('metadata')!.textContent, /ID: side_chibi_64_mvp/);
});

test('preview-card exposes outfit, zoom, step controls and both ui/message buttons with current state', async () => {
  const harness = await runPreview({ hostCapabilities: { message: { text: {} } }, hostContext: { displayMode: 'inline' } });
  const { elements } = harness;
  const canvas = elements.get('canvas')!;
  assert.equal(elements.get('outfit')!.value, 'adventurer_tunic', 'outfit select starts on the resolved defaultOutfit');
  assert.equal(elements.get('outfit')!.disabled, false);

  const originalColors = [...uniqueOpaqueRgb(canvas.lastSource?.imageData || undefined)].sort().join('|');
  elements.get('lut')!.value = 'ember';
  elements.get('lut')!.dispatch('change');
  await harness.flush();
  const emberColors = [...uniqueOpaqueRgb(canvas.lastSource?.imageData || undefined)].sort().join('|');
  assert.notEqual(emberColors, originalColors, 'LUT change must alter the rendered palette');
  elements.get('lut')!.value = 'original';
  elements.get('lut')!.dispatch('change');
  await harness.flush();

  elements.get('outfit')!.value = 'base';
  elements.get('outfit')!.dispatch('change');
  await harness.flush();
  const baseColors = uniqueOpaqueRgb(canvas.lastSource?.imageData || undefined);
  assert.ok(baseColors.has(BASE_ONLY_RGB.join(',')), 'base outfit shows base strip palette');
  assert.ok(!baseColors.has(OUTFIT_RGB.join(',')), 'base outfit must not show outfit palette');
  elements.get('outfit')!.value = 'adventurer_tunic';
  elements.get('outfit')!.dispatch('change');
  await harness.flush();
  assertOutfitPixels(canvas.lastSource?.imageData || undefined, 'preview-card outfit restore');

  const sizesBefore = harness.posted.filter((entry) => entry.message?.method === 'ui/notifications/size-changed').length;
  elements.get('scale')!.value = '8';
  elements.get('scale')!.dispatch('change');
  harness.flushRaf(1);
  assert.equal(canvas.width, 64 * 8);
  assert.equal(canvas.height, 80 * 8);
  assert.ok(harness.posted.filter((entry) => entry.message?.method === 'ui/notifications/size-changed').length > sizesBefore);

  assert.equal(elements.get('frame-label')!.textContent, 'Frame 1 / 4');
  elements.get('step')!.dispatch('click');
  await harness.flush();
  assert.equal(elements.get('play')!.textContent, 'Play');
  assert.equal(elements.get('frame-label')!.textContent, 'Frame 2 / 4');
  elements.get('play')!.dispatch('click');
  assert.equal(elements.get('play')!.textContent, 'Pause');

  elements.get('action')!.value = 'run';
  elements.get('action')!.dispatch('change');
  await harness.flush();
  elements.get('lut')!.value = 'frost';
  elements.get('lut')!.dispatch('change');
  await harness.flush();
  elements.get('feedback')!.dispatch('click');
  await harness.flush();
  let messages = requestParams(harness, 'ui/message');
  assert.equal(messages.length, 1);
  assert.ok(Array.isArray(messages[0]!.content));
  const redrawText = String(asRecord((messages[0]!.content as unknown[])[0]).text);
  assert.match(redrawText, /Request redraw for this action/);
  assert.match(redrawText, /rigId=side_chibi_64_mvp/);
  assert.match(redrawText, /action=run/);
  assert.match(redrawText, /direction=single/);
  assert.match(redrawText, /LUT=frost/);
  assert.match(redrawText, /outfit=adventurer_tunic/);

  elements.get('integrate')!.dispatch('click');
  await harness.flush();
  messages = requestParams(harness, 'ui/message');
  assert.equal(messages.length, 2);
  assert.ok(Array.isArray(messages[1]!.content));
  const integrateText = String(asRecord((messages[1]!.content as unknown[])[0]).text);
  assert.match(integrateText, /Integrate into project/);
  assert.match(integrateText, /rigId=side_chibi_64_mvp/);
  assert.match(integrateText, /<pxs-rig>|mountRig/);
  assert.equal(elements.get('feedback-status')!.textContent, 'Sent to chat.');
});

test('studio timeline pauses on frame click, supports step/flip/zoom, refresh, snippet copy, and integrate chat', async () => {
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
  assert.equal(elements.get('status')!.textContent, 'Paused on frame 3');

  elements.get('step')!.dispatch('click');
  await harness.flush();
  assert.equal(elements.get('frame-label')!.textContent, 'Frame 4 / 4');
  assert.equal(elements.get('play')!.textContent, 'Play');

  elements.get('play')!.dispatch('click');
  assert.equal(elements.get('play')!.textContent, 'Pause');

  canvas.ops.length = 0;
  elements.get('flip')!.dispatch('click');
  await harness.flush();
  assert.ok(canvas.ops.includes('scale:-1,1'), 'Flip L/R must mirror the canvas horizontally');
  canvas.ops.length = 0;
  elements.get('flip')!.dispatch('click');
  await harness.flush();
  assert.ok(!canvas.ops.includes('scale:-1,1'), 'second Flip L/R restores normal orientation');

  elements.get('scale')!.value = '8';
  elements.get('scale')!.dispatch('change');
  await harness.flush();
  assert.equal(canvas.width, 64 * 8);
  assert.equal(canvas.height, 80 * 8);

  const listCallsBefore = requestParams(harness, 'tools/call').filter((params) => params.name === 'pxs_list_rigs').length;
  elements.get('refresh')!.dispatch('click');
  await harness.flush();
  const listCallsAfter = requestParams(harness, 'tools/call').filter((params) => params.name === 'pxs_list_rigs').length;
  assert.equal(listCallsAfter, listCallsBefore + 1, 'Refresh calls app-only pxs_list_rigs');

  const snippetHtml = elements.get('snippet-html')!.textContent;
  assert.match(
    snippetHtml,
    /<pxs-rig id="pxs-rig-side_chibi_64_mvp" src="\/api\/rigs\/side_chibi_64_mvp" action="idle" direction="S" palette="original" outfit="adventurer_tunic" scale="8"><\/pxs-rig>/,
  );
  const snippetJs = elements.get('snippet-js')!.textContent;
  assert.match(snippetJs, /import \{ loadRig, mountRig \} from 'pxs-gen';/);
  assert.match(snippetJs, /mountRig\(canvas, bundle, \{ action: "idle", direction: "S", palette: "original", outfit: "adventurer_tunic", scale: 8 \}\);/);

  elements.get('copy-snippet')!.dispatch('click');
  await harness.flush();
  assert.equal(harness.clipboard.length, 1);
  assert.ok(harness.clipboard[0]!.includes(snippetHtml));
  assert.ok(harness.clipboard[0]!.includes(snippetJs));
  assert.equal(elements.get('copy-status')!.textContent, 'Copied integration snippet.');

  elements.get('action')!.value = 'run';
  elements.get('action')!.dispatch('change');
  await harness.flush();
  elements.get('lut')!.value = 'ember';
  elements.get('lut')!.dispatch('change');
  await harness.flush();
  elements.get('outfit')!.value = 'base';
  elements.get('outfit')!.dispatch('change');
  await harness.flush();
  assert.match(elements.get('snippet-html')!.textContent, /action="run" direction="S" palette="ember" outfit="none" scale="8"/);

  elements.get('integrate')!.dispatch('click');
  await harness.flush();
  const messages = requestParams(harness, 'ui/message');
  assert.equal(messages.length, 1);
  assert.ok(Array.isArray(messages[0]!.content));
  const integrateText = String(asRecord((messages[0]!.content as unknown[])[0]).text);
  assert.match(integrateText, /Integrate into project/);
  assert.match(integrateText, /rigId=side_chibi_64_mvp/);
  assert.match(integrateText, /<pxs-rig/);
});

test('studio Weapon, Headgear, and VFX toggles render gear and taxonomy.vfxRefs overlays', async () => {
  const harness = await runStudio({ hostCapabilities: { message: { text: {} } }, hostContext: { displayMode: 'aux_pane' } });
  const { elements } = harness;
  const canvas = elements.get('canvas')!;
  assertOutfitPixels(canvas.lastSource?.imageData || undefined, 'studio before weapon');
  const baseSignature = imageSignature(canvas.lastSource?.imageData || undefined);
  const weapon = elements.get('show-weapon')!;
  weapon.checked = true;
  weapon.dispatch('change');
  await harness.flush();
  const weaponSignature = imageSignature(canvas.lastSource?.imageData || undefined);
  assert.notEqual(weaponSignature, baseSignature, 'Weapon toggle must render the rig weapon overlay');
  weapon.checked = false;
  weapon.dispatch('change');
  await harness.flush();
  assert.equal(imageSignature(canvas.lastSource?.imageData || undefined), baseSignature);

  elements.get('action')!.value = 'cast';
  elements.get('action')!.dispatch('change');
  await harness.flush();
  const castSignature = imageSignature(canvas.lastSource?.imageData || undefined);
  const vfx = elements.get('show-vfx')!;
  vfx.checked = true;
  vfx.dispatch('change');
  await harness.flush();
  assert.notEqual(imageSignature(canvas.lastSource?.imageData || undefined), castSignature, 'VFX toggle must render taxonomy.vfxRefs overlays');

  const cozy = await runStudio({
    rig: loadRig(COZY_PILOT_RIG_PATH),
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane' },
  });
  const cozyCanvas = cozy.elements.get('canvas')!;
  const cozyBase = imageSignature(cozyCanvas.lastSource?.imageData || undefined);
  const headgear = cozy.elements.get('show-headgear')!;
  headgear.checked = true;
  headgear.dispatch('change');
  await cozy.flush();
  assert.notEqual(imageSignature(cozyCanvas.lastSource?.imageData || undefined), cozyBase, 'Headgear toggle must render the rig hat overlay');
});

test('file-viewer renders metadata, timeline, zoom, step, and copyable integration snippet', async () => {
  const file = { name: 'hero.pxsrig', resourceUri: 'antigravity-file://uuid/hero.pxsrig' };
  const harness = await runFileViewer({ hostContext: { displayMode: 'inline' }, file });
  const { elements } = harness;
  assert.equal(elements.get('status')!.textContent, 'Live preview');
  const metadata = elements.get('metadata')!.textContent;
  assert.match(metadata, /File: hero\.pxsrig/);
  assert.match(metadata, /ID: side_chibi_64_mvp/);
  assert.match(metadata, /Schema: pxs-rig-character\/1/);
  assert.match(metadata, /Profile: /);
  assert.match(metadata, /Cell: 64px/);
  assert.match(metadata, /Viewport: 64x80/);
  assert.match(metadata, /Actions \(14\): idle, walk/);
  assert.match(metadata, /Outfits \(1\): adventurer_tunic/);
  assert.match(metadata, /Default outfit: adventurer_tunic/);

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

  elements.get('scale')!.value = '8';
  elements.get('scale')!.dispatch('change');
  await harness.flush();
  assert.equal(canvas.width, 64 * 8);
  assert.equal(canvas.height, 80 * 8);

  const snippetHtml = elements.get('snippet-html')!.textContent;
  assert.match(
    snippetHtml,
    /<pxs-rig id="pxs-rig-side_chibi_64_mvp" src="\/api\/rigs\/side_chibi_64_mvp" action="idle" direction="S" palette="original" outfit="adventurer_tunic" scale="8"><\/pxs-rig>/,
  );
  assert.match(
    elements.get('snippet-js')!.textContent,
    /mountRig\(canvas, bundle, \{ action: "idle", direction: "S", palette: "original", outfit: "adventurer_tunic", scale: 8 \}\);/,
  );
  elements.get('copy-snippet')!.dispatch('click');
  await harness.flush();
  assert.equal(harness.clipboard.length, 1);
  assert.ok(harness.clipboard[0]!.includes(snippetHtml));
  assert.equal(elements.get('copy-status')!.textContent, 'Copied integration snippet.');

  elements.get('lut')!.value = 'forest';
  elements.get('lut')!.dispatch('change');
  await harness.flush();
  assert.match(elements.get('snippet-html')!.textContent, /palette="forest"/);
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
  const cozyButton = harness.elements.get('builtin-list')!.children.find((button) => button.title === 'cozy_48_pilot');
  assert.ok(cozyButton, 'expected cozy library button');
  cozyButton.dispatch('click');
  await harness.flush();
  harness.flushRaf(1);
  assert.equal(harness.rafPending(), 1, 'switching rigs must not leave the previous RAF loop running');
  harness.flushRaf(2);
  assert.equal(harness.rafPending(), 1, 'draining RAF callbacks must reschedule exactly one loop');
  assert.equal(harness.elements.get('timeline')!.children.length, cozyPlan.frameCount);
  assert.equal(harness.elements.get('frame-label')!.textContent, 'Frame 1 / ' + cozyPlan.frameCount);
  const cozyViewport = computeViewport(cozyRig);
  const cozyScale = defaultScaleForViewport(cozyViewport.viewportW, cozyViewport.viewportH, 240, 8);
  const cozyGeom = computeDrawGeometry(cozyViewport.viewportW, cozyViewport.viewportH, cozyViewport.offsetY, cozyScale, cozyPlan.frameW, cozyPlan.frameH);
  assert.equal(harness.elements.get('canvas')!.width, cozyGeom.canvasW, 'stale player must not redraw old geometry');
  assert.equal(harness.elements.get('canvas')!.height, cozyGeom.canvasH);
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
  const emptyButton = harness.elements.get('builtin-list')!.children.find((button) => button.title === 'empty_rig');
  assert.ok(emptyButton, 'expected empty rig library button');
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
  assert.equal(harness.elements.get('app-title')!.textContent, 'side_chibi_64_mvp');
  holdReads = true;
  const buttonFor = (target: Harness, id: string) => target.elements.get('builtin-list')!.children.find((button) => button.title === id);
  const cozyButton = buttonFor(harness, 'cozy_48_pilot');
  const studioButton = buttonFor(harness, 'studio_64_pilot');
  assert.ok(cozyButton && studioButton);
  cozyButton.dispatch('click');
  studioButton.dispatch('click');
  const cozyRequest = findHeldRequest(harness, 'tools/call', (params) => asRecord(params.arguments).rigId === 'cozy_48_pilot');
  const studioRequest = findHeldRequest(harness, 'tools/call', (params) => asRecord(params.arguments).rigId === 'studio_64_pilot');
  deliverRpcResult(harness, studioRequest.id, rigToolResult(studioRig, 'studio_64_pilot'));
  await harness.flush();
  assert.equal(harness.elements.get('app-title')!.textContent, 'studio_64_pilot');
  assert.equal(harness.elements.get('timeline')!.children.length, studioPlan.frameCount);
  deliverRpcResult(harness, cozyRequest.id, rigToolResult(cozyRig, 'cozy_48_pilot'));
  await harness.flush();
  assert.equal(harness.elements.get('app-title')!.textContent, 'studio_64_pilot', 'stale success must not replace the newer rig');
  assert.equal(harness.elements.get('timeline')!.children.length, studioPlan.frameCount);
  assert.equal(harness.elements.get('status')!.textContent, 'Live preview');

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
  assert.equal(errorHarness.elements.get('app-title')!.textContent, 'studio_64_pilot');
  deliverRpcError(errorHarness, staleErrorRequest.id, 'stale rig load failed');
  await errorHarness.flush();
  assert.equal(errorHarness.elements.get('app-title')!.textContent, 'studio_64_pilot', 'stale error must not clear the newer rig');
  assert.equal(errorHarness.elements.get('timeline')!.children.length, studioPlan.frameCount);
  assert.equal(errorHarness.elements.get('status')!.textContent, 'Live preview');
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
  assert.match(harness.elements.get('metadata')!.textContent, /ID: cozy_48_pilot/);
  deliverRpcResult(harness, readA.id, fileContentsResult(fileA.resourceUri, JSON.stringify(sideRig)));
  await harness.flush();
  assert.equal(harness.elements.get('file-name')!.textContent, 'cozy.pxsrig', 'stale read must not relabel the viewer');
  assert.match(harness.elements.get('metadata')!.textContent, /ID: cozy_48_pilot/);
  assert.doesNotMatch(harness.elements.get('metadata')!.textContent, /ID: side_chibi_64_mvp/);

  holdReads = false;
  harness.elements.get('save-outfit')!.dispatch('click');
  await harness.flush();
  assert.equal(harness.elements.get('save-status')!.textContent, 'Saved default outfit: cozy_tunic', 'stale read must not trigger a disk-change abort');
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
  assert.equal(errorHarness.elements.get('status')!.textContent, 'Live preview');
  assert.equal(errorHarness.elements.get('error')!.hidden, true, 'stale error must not show the error state');
  assert.equal(errorHarness.elements.get('stage')!.hidden, false);
  assert.equal(errorHarness.elements.get('file-name')!.textContent, 'cozy.pxsrig');
  assert.match(errorHarness.elements.get('metadata')!.textContent, /ID: cozy_48_pilot/);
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
  assert.equal(harness.elements.get('builtin-list')!.children[0]!.textContent, 'No demo rigs found.');
  harness.deliver({ jsonrpc: '2.0', method: 'ui/notifications/tool-input', params: { arguments: { dir: 'missing-dir' } } });
  harness.elements.get('refresh')!.dispatch('click');
  await harness.flush();
  const listCalls = requestParams(harness, 'tools/call').filter((params) => params.name === 'pxs_list_rigs');
  assert.equal(listCalls.filter((params) => asRecord(params.arguments).dir === 'missing-dir').length, 1);
  assert.equal(listCalls.filter((params) => asRecord(params.arguments).dir === undefined).length, 2, 'failed dir scan retries without dir');
  assert.equal(harness.elements.get('builtin-list')!.children.length, 8, 'built-in demo rigs still populate after dir error');
  const statusText = harness.elements.get('status')!.textContent;
  assert.match(statusText, /Directory scan error/);
  assert.match(statusText, /showing built-in demo rigs/);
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
  preview.elements.get('feedback')!.dispatch('click');
  await preview.flush();
  preview.elements.get('integrate')!.dispatch('click');
  await preview.flush();
  const previewMessages = requestParams(preview, 'ui/message');
  assert.equal(previewMessages.length, 2);
  for (const payload of previewMessages) {
    const text = String(asRecord((payload.content as unknown[])[0]).text);
    assert.ok(text.length < 512, `preview message must stay short, got ${text.length}`);
    assert.doesNotMatch(text, /[\u0000-\u001f]/);
  }
  const redrawText = String(asRecord((previewMessages[0]!.content as unknown[])[0]).text);
  assert.match(redrawText, /rigId=evil x/);
  assert.match(redrawText, /action=idle a/);

  const studio = await runStudio({
    rig: crafted,
    hostCapabilities: { message: { text: {} } },
    hostContext: { displayMode: 'aux_pane' },
  });
  studio.elements.get('feedback')!.dispatch('click');
  await studio.flush();
  studio.elements.get('integrate')!.dispatch('click');
  await studio.flush();
  const studioMessages = requestParams(studio, 'ui/message');
  assert.equal(studioMessages.length, 2);
  for (const payload of studioMessages) {
    const text = String(asRecord((payload.content as unknown[])[0]).text);
    assert.ok(text.length < 1024, `studio message must stay short, got ${text.length}`);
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

const SHIBA_RIG_PATH = join(REPO_ROOT, 'packages', 'viewer', 'assets', 'quadpet64-shiba-data.json');
const PILOT_RIG_PATH = join(REPO_ROOT, 'packages', 'viewer', 'assets', 'heroic128-pilot-data.json');
const MVP_ASSET_RIG_PATH = join(REPO_ROOT, 'packages', 'viewer', 'assets', 'mvp-data.json');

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
  assert.ok(first.id !== undefined);
  deliver({ jsonrpc: '2.0', method: 'ui/notifications/tool-input', params: { id: 999999 } });
  deliver({ jsonrpc: '2.0', id: first.id, result: { ok: true } });
  assert.deepEqual(await pending, { ok: true });

  const msgPromise = bridge.sendMessage('Adjust palette contrast');
  const msgWire = posted[posted.length - 1]!;
  assert.equal(msgWire.method, 'ui/message');
  assert.deepEqual(msgWire.params, { role: 'user', content: [{ type: 'text', text: 'Adjust palette contrast' }] });
  assert.deepEqual(buildUserMessagePayload('x'), { role: 'user', content: [{ type: 'text', text: 'x' }] });
  deliver({ jsonrpc: '2.0', id: msgWire.id, result: { delivered: true } });
  assert.deepEqual(await msgPromise, { delivered: true });

  const failPromise = bridge.request('ui/message', buildUserMessagePayload('fail'));
  const failWire = posted[posted.length - 1]!;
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
  assert.deepEqual(shiba.direction.available, ['S', 'SE', 'E', 'NE', 'N']);
  assert.equal(shiba.weapon.visible, true);
  assert.equal(shiba.headgear.visible, true);
  assert.equal(shiba.headgear.disabled, false);
  assert.equal(shiba.vfx.visible, false);

  const pilotRig = loadRig(PILOT_RIG_PATH);
  const pilot = buildCapabilityGating(pilotRig);
  assert.equal(pilot.motion.kind, 'static');
  assert.deepEqual(pilot.direction.available, ['S', 'E', 'N']);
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
    path: 'packages/workspace/rigs/side_chibi_64_mvp/rig.json',
    bytes: 20480,
    locale: 'zh-CN',
  });
  assert.equal(model.open, false);
  assert.equal(model.title, '详情');
  assert.ok(model.specs.length >= 7);
  assert.ok(model.specs.every((spec) => spec.translate === 'no' && spec.value.length > 0));
  assert.ok(model.specs.every((spec) => !spec.value.includes('/api/rigs/')));
  assert.ok(model.specs.some((spec) => spec.value === './packages/workspace/rigs/side_chibi_64_mvp/rig.json'));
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
    assert.match(html, /<style id="pxs-atelier-shared">/);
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
