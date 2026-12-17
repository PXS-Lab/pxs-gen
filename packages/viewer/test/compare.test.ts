import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
  ACTION_LIB_VERSION,
  BASE_ID,
  type ActionExtension,
  type PoseRaster,
  type V2Bundle,
} from '@pxs-gen/protocol';
import { compileV2Bundle } from '@pxs-gen/pixel';

import {
  COMPARE_MODES,
  buildWhiteboxCharacter,
  comparisonCanvasSize,
  comparisonOverflowOutlines,
  drawComparison,
} from '../assets/compare.js';
import { mountViewerApp } from '../assets/app.js';

const CLOTH: [string, string, string] = ['#112233', '#445566', '#778899'];
const SIZE = 64;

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
      vfxRamps: {},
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

function addPart(bundle: MutableBundle, slot: string, id: string, raster: PoseRaster): void {
  bundle.parts[slot] = { id, slot, raster: { default: raster } };
  bundle.palette.slotRamps[slot] = 'cloth';
}

function extension(id: string): ActionExtension {
  return {
    schemaVersion: 'pxs-action-ext/2.0',
    id,
    name: `Extension ${id}`,
    loop: false,
    frames: [{ durationMs: 100, layers: {} }],
  };
}

function comparisonBundle(): V2Bundle {
  return baseBundle((bundle) => {
    addPart(bundle, 'head', 'delta-head', { grid: ['1111'], anchor: [0, 0] });
    const row = new Array<string>(27).fill('.');
    row[20] = '1';
    row[26] = '1';
    addPart(bundle, 'weapon', 'wide-blade', { grid: [row.join('')], anchor: [0, 0] });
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
    bundle.actionExtensions = [extension('ext_slash')];
  });
}

function bodyOnlyBundle(full: V2Bundle): V2Bundle {
  const { vfxParts: _vfxParts, vfx: _vfx, ...rest } = full;
  return {
    ...rest,
    parts: { head: full.parts.head! },
    equipment: {},
  };
}

interface DrawOperation {
  kind: 'createImageData' | 'putImageData' | 'clearRect' | 'drawImage';
  width?: number;
  height?: number;
  x?: number;
  y?: number;
  data?: Uint8ClampedArray;
}

function imageDataBytes(imageData: unknown): Uint8ClampedArray {
  assert.ok(typeof imageData === 'object' && imageData !== null && 'data' in imageData);
  const { data } = imageData;
  assert.ok(data instanceof Uint8ClampedArray);
  return data;
}

class PixelStoreContext {
  readonly width: number;
  readonly height: number;
  readonly surface: Uint8ClampedArray;
  readonly operations: DrawOperation[] = [];

  constructor(width = SIZE, height = SIZE) {
    this.width = width;
    this.height = height;
    this.surface = new Uint8ClampedArray(width * height * 4);
  }

  get globalAlpha(): number {
    throw new Error('globalAlpha must not be read');
  }

  set globalAlpha(_value: number) {
    throw new Error('globalAlpha must not be written');
  }

  get globalCompositeOperation(): string {
    throw new Error('globalCompositeOperation must not be read');
  }

  set globalCompositeOperation(_value: string) {
    throw new Error('globalCompositeOperation must not be written');
  }

  createImageData(width: number, height: number): { data: Uint8ClampedArray } {
    this.operations.push({ kind: 'createImageData', width, height });
    return { data: new Uint8ClampedArray(width * height * 4) };
  }

  putImageData(imageData: unknown, x: number, y: number): void {
    const data = Uint8ClampedArray.from(imageDataBytes(imageData));
    const size = Math.round(Math.sqrt(data.length / 4));
    this.operations.push({ kind: 'putImageData', x, y, data });
    for (let row = 0; row < size; row += 1) {
      for (let column = 0; column < size; column += 1) {
        const destinationX = column + x;
        const destinationY = row + y;
        if (
          destinationX < 0 || destinationY < 0
          || destinationX >= this.width || destinationY >= this.height
        ) {
          continue;
        }
        const sourceOffset = (row * size + column) * 4;
        const destinationOffset = (destinationY * this.width + destinationX) * 4;
        this.surface[destinationOffset] = data[sourceOffset]!;
        this.surface[destinationOffset + 1] = data[sourceOffset + 1]!;
        this.surface[destinationOffset + 2] = data[sourceOffset + 2]!;
        this.surface[destinationOffset + 3] = data[sourceOffset + 3]!;
      }
    }
  }

  drawImage(_source: unknown, x: number, y: number, width: number, height: number): void {
    this.operations.push({ kind: 'drawImage', x, y, width, height });
  }

  clearRect(x: number, y: number, width: number, height: number): void {
    this.operations.push({ kind: 'clearRect', x, y, width, height });
    for (let row = Math.max(0, y); row < Math.min(this.height, y + height); row += 1) {
      for (let column = Math.max(0, x); column < Math.min(this.width, x + width); column += 1) {
        const offset = (row * this.width + column) * 4;
        this.surface[offset] = 0;
        this.surface[offset + 1] = 0;
        this.surface[offset + 2] = 0;
        this.surface[offset + 3] = 0;
      }
    }
  }

  pixel(x: number, y: number): number[] {
    const offset = (y * this.width + x) * 4;
    return Array.from(this.surface.slice(offset, offset + 4));
  }

  resetOperations(): void {
    this.operations.length = 0;
  }
}

interface TestFrame {
  actionId: string;
  frameIndex: number;
  width: 64;
  height: 64;
  durationMs: number;
  rgba: Uint8ClampedArray;
}

function setPixel(
  rgba: Uint8ClampedArray,
  x: number,
  y: number,
  red: number,
  green: number,
  blue: number,
  alpha: number,
): void {
  const offset = (y * SIZE + x) * 4;
  rgba[offset] = red;
  rgba[offset + 1] = green;
  rgba[offset + 2] = blue;
  rgba[offset + 3] = alpha;
}

function makeFrame(edit: (rgba: Uint8ClampedArray) => void): TestFrame {
  const rgba = new Uint8ClampedArray(SIZE * SIZE * 4);
  edit(rgba);
  return {
    actionId: 'idle',
    frameIndex: 0,
    width: 64,
    height: 64,
    durationMs: 100,
    rgba,
  };
}

// Independent straight-RGBA oracle for compiled frames (alpha is 0 or 255).
function oracleComposite(base: Uint8ClampedArray, current: Uint8ClampedArray): Uint8ClampedArray {
  const expected = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let offset = 0; offset < expected.length; offset += 4) {
    const baseAlpha = base[offset + 3]!;
    const currentAlpha = current[offset + 3]!;
    if (currentAlpha === 255) {
      expected[offset] = current[offset]!;
      expected[offset + 1] = current[offset + 1]!;
      expected[offset + 2] = current[offset + 2]!;
      expected[offset + 3] = 255;
    } else if (currentAlpha === 0 && baseAlpha === 255) {
      expected[offset] = base[offset]!;
      expected[offset + 1] = base[offset + 1]!;
      expected[offset + 2] = base[offset + 2]!;
      expected[offset + 3] = 128;
    }
  }
  return expected;
}

class FakeElement {
  readonly tagName: string;
  children: Array<FakeElement | { textContent: string }> = [];
  listeners = new Map<string, Array<(event: unknown) => void>>();
  style: Record<string, string> = {};
  dataset: Record<string, string> = {};
  attributes = new Map<string, string>();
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
  context: PixelStoreContext | null = null;

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }

  get firstElementChild(): FakeElement | null {
    return this.children.find((child): child is FakeElement => child instanceof FakeElement) ?? null;
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }

  append(...nodes: Array<FakeElement | { textContent: string }>): void {
    this.children.push(...nodes);
  }

  replaceChildren(...nodes: Array<FakeElement | { textContent: string }>): void {
    this.children = [...nodes];
  }

  addEventListener(type: string, listener: (event: unknown) => void): void {
    const existing = this.listeners.get(type) ?? [];
    existing.push(listener);
    this.listeners.set(type, existing);
  }

  dispatch(type: string): void {
    const event = { target: this, currentTarget: this };
    for (const listener of this.listeners.get(type) ?? []) listener(event);
  }

  getContext(): PixelStoreContext {
    if (!this.context) this.context = new PixelStoreContext(128, 64);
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

test('buildWhiteboxCharacter keeps body deltas while removing equipment and VFX', () => {
  const bundle = comparisonBundle();
  const full = compileV2Bundle(bundle).character;
  const whitebox = buildWhiteboxCharacter(bundle);
  const expected = compileV2Bundle(bundle, { hideEquipment: true }).character;
  const bodyOnly = compileV2Bundle(bodyOnlyBundle(bundle)).character;

  assert.equal(whitebox.contentHash, expected.contentHash);
  assert.notEqual(whitebox.contentHash, full.contentHash);
  assert.equal(
    full.diagnostics.some((entry) => entry.code === 'EDGE_OVERFLOW'),
    true,
  );
  assert.equal(
    whitebox.diagnostics.some((entry) => entry.code === 'EDGE_OVERFLOW'),
    false,
  );
  const fullFrame = full.frames.ext_slash!.frames[0]!;
  const whiteboxFrame = whitebox.frames.ext_slash!.frames[0]!;
  const bodyOnlyFrame = bodyOnly.frames.ext_slash!.frames[0]!;
  assert.deepEqual(whiteboxFrame.rgba, bodyOnlyFrame.rgba);
  assert.notDeepEqual(whiteboxFrame.rgba, fullFrame.rgba);
});

test('onion-skin uses one core composite with half-alpha base visibility and no repeat ghost', () => {
  const base = makeFrame((rgba) => {
    setPixel(rgba, 0, 0, 10, 20, 30, 255);
    setPixel(rgba, 2, 0, 70, 80, 90, 255);
  });
  const current = makeFrame((rgba) => {
    setPixel(rgba, 1, 0, 40, 50, 60, 255);
    setPixel(rgba, 2, 0, 100, 110, 120, 255);
    setPixel(rgba, 10, 0, 200, 210, 220, 255);
  });
  const context = new PixelStoreContext();

  drawComparison(context, { mode: 'onion-skin', currentFrame: current, baseFrame: base });

  assert.deepEqual(context.operations.map((operation) => operation.kind), [
    'clearRect',
    'createImageData',
    'putImageData',
  ]);
  assert.deepEqual(context.operations[0], { kind: 'clearRect', x: 0, y: 0, width: 64, height: 64 });
  assert.deepEqual(context.operations[1], { kind: 'createImageData', width: 64, height: 64 });
  assert.equal(context.operations[2]!.x, 0);
  assert.equal(context.operations[2]!.y, 0);
  assert.deepEqual(context.pixel(0, 0), [10, 20, 30, 128]);
  assert.deepEqual(context.pixel(1, 0), [40, 50, 60, 255]);
  assert.deepEqual(context.pixel(2, 0), [100, 110, 120, 255]);
  assert.deepEqual(context.pixel(3, 0), [0, 0, 0, 0]);
  assert.deepEqual(context.surface, oracleComposite(base.rgba, current.rgba));

  const secondBase = makeFrame((rgba) => {
    setPixel(rgba, 20, 1, 5, 15, 25, 255);
  });
  const secondCurrent = makeFrame((rgba) => {
    setPixel(rgba, 30, 1, 120, 130, 140, 255);
  });
  drawComparison(context, {
    mode: 'onion-skin',
    currentFrame: secondCurrent,
    baseFrame: secondBase,
  });

  const expectedSecond = oracleComposite(secondBase.rgba, secondCurrent.rgba);
  assert.deepEqual(context.surface, expectedSecond);
  assert.deepEqual(context.pixel(20, 1), [5, 15, 25, 128]);
  assert.deepEqual(context.pixel(30, 1), [120, 130, 140, 255]);
  assert.deepEqual(context.pixel(10, 0), [0, 0, 0, 0]);
  assert.deepEqual(context.pixel(0, 0), [0, 0, 0, 0]);
  assert.equal(context.operations.filter((operation) => operation.kind === 'putImageData').length, 2);
  assert.equal(context.operations.filter((operation) => operation.kind === 'clearRect').length, 2);

  const fresh = new PixelStoreContext();
  drawComparison(fresh, {
    mode: 'onion-skin',
    currentFrame: secondCurrent,
    baseFrame: secondBase,
  });
  assert.deepEqual(context.surface, fresh.surface);
});

test('onion-skin composites compiled current and whitebox frames through one core call', () => {
  const bundle = comparisonBundle();
  const current = compileV2Bundle(bundle).character.frames.ext_slash!.frames[0]!;
  const whitebox = buildWhiteboxCharacter(bundle).frames.ext_slash!.frames[0]!;
  const context = new PixelStoreContext();

  drawComparison(context, {
    mode: 'onion-skin',
    currentFrame: current,
    baseFrame: whitebox,
  });

  assert.deepEqual(context.operations.map((operation) => operation.kind), [
    'clearRect',
    'createImageData',
    'putImageData',
  ]);
  assert.deepEqual(context.operations[2]!.data, oracleComposite(whitebox.rgba, current.rgba));
  assert.deepEqual(context.surface, oracleComposite(whitebox.rgba, current.rgba));
});

test('side-by-side draws two fixed 64x64 frames at x=0 and x=64 without the compositor', () => {
  const bundle = comparisonBundle();
  const current = compileV2Bundle(bundle).character;
  const whitebox = buildWhiteboxCharacter(bundle);
  const currentFrame = current.frames.ext_slash!.frames[0]!;
  const baseFrame = whitebox.frames.ext_slash!.frames[0]!;
  const context = new PixelStoreContext(128, 64);

  drawComparison(context, {
    mode: 'side-by-side',
    currentFrame,
    baseFrame,
  });

  assert.deepEqual(context.operations.map((operation) => operation.kind), [
    'createImageData',
    'putImageData',
    'createImageData',
    'putImageData',
  ]);
  const [firstCreate, firstPut, secondCreate, secondPut] = context.operations;
  assert.equal(firstCreate!.width, 64);
  assert.equal(firstCreate!.height, 64);
  assert.equal(firstPut!.x, 0);
  assert.equal(firstPut!.y, 0);
  assert.deepEqual(firstPut!.data, currentFrame.rgba);
  assert.equal(secondCreate!.width, 64);
  assert.equal(secondCreate!.height, 64);
  assert.equal(secondPut!.x, 64);
  assert.equal(secondPut!.y, 0);
  assert.deepEqual(secondPut!.data, baseFrame.rgba);
  assert.equal(context.operations.some((operation) => operation.kind === 'clearRect'), false);
  assert.deepEqual(context.pixel(64, 0), [
    baseFrame.rgba[0],
    baseFrame.rgba[1],
    baseFrame.rgba[2],
    baseFrame.rgba[3],
  ]);
});

test('comparison modes expose fixed canvas geometry and reject unknown modes', () => {
  assert.deepEqual([...COMPARE_MODES], ['onion-skin', 'side-by-side']);
  assert.deepEqual(comparisonCanvasSize('onion-skin'), { width: 64, height: 64 });
  assert.deepEqual(comparisonCanvasSize('side-by-side'), { width: 128, height: 64 });
  assert.throws(() => comparisonCanvasSize('overlay'), /unknown comparison mode/i);
  const frame = makeFrame(() => {});
  assert.throws(
    () => drawComparison(new PixelStoreContext(), {
      mode: 'overlay',
      currentFrame: frame,
      baseFrame: frame,
    }),
    /unknown comparison mode/i,
  );
});

test('side-by-side overflow outlines stay clipped to the current frame off the whitebox', () => {
  const rightEdge = [{ x: 64, y: 41, width: 1, height: 1 }];
  assert.deepEqual(comparisonOverflowOutlines('side-by-side', rightEdge), []);
  assert.deepEqual(comparisonOverflowOutlines('side-by-side', [
    { x: -1, y: 4, width: 1, height: 1 },
    { x: 5, y: 64, width: 1, height: 1 },
  ]), []);
  assert.deepEqual(
    comparisonOverflowOutlines('side-by-side', [{ x: 63, y: 20, width: 1, height: 1 }]),
    [{ x: 63, y: 20, width: 1, height: 1 }],
  );
  assert.deepEqual(comparisonOverflowOutlines('onion-skin', rightEdge), rightEdge);
});

test('buildWhiteboxCharacter forwards facing to compile while keeping equipment hidden', () => {
  const bundle = comparisonBundle();
  assert.equal(
    buildWhiteboxCharacter(bundle, { facing: 'w' }).contentHash,
    compileV2Bundle(bundle, { hideEquipment: true, facing: 'w' }).character.contentHash,
  );
});

test('slot toggle renders once after state commit with no duplicate selectAction redraw', () => {
  const createdCanvases: FakeElement[] = [];
  const documentStub = {
    createElement(tag: string): FakeElement {
      const node = new FakeElement(tag);
      if (tag === 'canvas') createdCanvases.push(node);
      return node;
    },
    createTextNode(text: string): { textContent: string } {
      return { textContent: text };
    },
  };
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: documentStub,
  });
  try {
    const root = new FakeElement('div');
    const app = mountViewerApp(root, comparisonBundle());
    assert.equal(app.getDeck().enabled, true);
    assert.equal(createdCanvases.length, 2);
    const canvas = createdCanvases[0]!;
    const stageCanvas = createdCanvases[1]!;
    const context = canvas.context!;
    const stageContext = stageCanvas.context!;
    const selects = findAll(root, (node) => node.tagName === 'SELECT');
    const compareSelect = selects.find((select) =>
      select.children.some((child) => child instanceof FakeElement && child.value === 'onion-skin'))!;
    const slotInputs = new Map(
      findAll(root, (node) => node.tagName === 'INPUT' && typeof node.dataset.slot === 'string')
        .map((input) => [input.dataset.slot, input]),
    );
    assert.equal(slotInputs.size, 14);

    context.resetOperations();
    stageContext.resetOperations();
    const weapon = slotInputs.get('weapon')!;
    weapon.checked = false;
    weapon.dispatch('change');
    assert.equal(app.getSlotState().disabled.has('weapon'), true);
    assert.equal(weapon.checked, false);
    assert.equal(stageContext.operations.filter((operation) => operation.kind === 'createImageData').length, 1);
    assert.equal(stageContext.operations.filter((operation) => operation.kind === 'putImageData').length, 1);
    assert.equal(stageContext.operations.filter((operation) => operation.kind === 'clearRect').length, 0);
    assert.equal(context.operations.filter((operation) => operation.kind === 'drawImage').length, 1);
    assert.equal(context.operations.filter((operation) => operation.kind === 'putImageData').length, 0);

    compareSelect.value = 'onion-skin';
    compareSelect.dispatch('change');
    context.resetOperations();
    stageContext.resetOperations();
    const vfx = slotInputs.get('vfx')!;
    vfx.checked = false;
    vfx.dispatch('change');
    assert.equal(app.getSlotState().disabled.has('vfx'), true);
    assert.equal(stageContext.operations.filter((operation) => operation.kind === 'clearRect').length, 1);
    assert.equal(stageContext.operations.filter((operation) => operation.kind === 'putImageData').length, 2);
    assert.equal(stageContext.operations.filter((operation) => operation.kind === 'createImageData').length, 2);
    assert.equal(context.operations.filter((operation) => operation.kind === 'drawImage').length, 1);
  } finally {
    if (previousDocument) Object.defineProperty(globalThis, 'document', previousDocument);
    else Reflect.deleteProperty(globalThis, 'document');
  }
});

test('compare and app stay browser-only with no network, storage or direct pixel writes', async () => {
  const [compareSource, appSource] = await Promise.all([
    readFile(new URL('../assets/compare.js', import.meta.url), 'utf8'),
    readFile(new URL('../assets/app.js', import.meta.url), 'utf8'),
  ]);
  for (const source of [compareSource, appSource]) {
    assert.ok(source.length > 0, 'source scanned');
    assert.doesNotMatch(source, /\bfrom\s+['"]node:|\brequire\(|\bimport\s*\(\s*['"]node:/);
    assert.doesNotMatch(source, /\bfetch\(|XMLHttpRequest|WebSocket|EventSource|\/api\//);
    assert.doesNotMatch(source, /sessionStorage|localStorage|Authorization/);
    assert.doesNotMatch(source, /\b(putImageData|createImageData|getImageData|fillRect)\b/);
  }
  assert.doesNotMatch(compareSource, /\b(document|window)\b/);
  assert.doesNotMatch(compareSource, /globalAlpha/);
});
