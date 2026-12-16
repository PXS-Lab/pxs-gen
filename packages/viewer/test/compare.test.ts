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
  drawComparison,
} from '../assets/compare.js';

const CLOTH = ['#112233', '#445566', '#778899'];

interface MutablePart {
  id: string;
  slot: string;
  raster: { default: PoseRaster };
  vfxId?: string;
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
    frames: [{ pose: 'default', durationMs: 100 }],
  };
}

function comparisonBundle(): V2Bundle {
  return baseBundle((bundle) => {
    addPart(bundle, 'head', 'delta-head', { grid: ['1111'], anchor: [0, 0] });
    const row = new Array<string>(27).fill('.');
    row[0] = '1';
    row[26] = '1';
    addPart(bundle, 'weapon', 'wide-blade', { grid: [row.join('')], anchor: [0, 0] });
    bundle.equipment.weapon = 'wide-blade';
    bundle.vfxParts = {
      spark: {
        id: 'spark',
        slot: 'vfx',
        vfxId: 'vfx_slash_arc',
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
  kind: 'createImageData' | 'putImageData' | 'clearRect';
  width?: number;
  height?: number;
  x?: number;
  y?: number;
  alpha: number;
  data?: Uint8ClampedArray;
}

class RecordingContext {
  globalAlpha = 1;
  readonly operations: DrawOperation[] = [];

  createImageData(width: number, height: number): { data: Uint8ClampedArray } {
    this.operations.push({
      kind: 'createImageData',
      width,
      height,
      alpha: this.globalAlpha,
    });
    return { data: new Uint8ClampedArray(width * height * 4) };
  }

  putImageData(imageData: unknown, x: number, y: number): void {
    assert.ok(typeof imageData === 'object' && imageData !== null && 'data' in imageData);
    assert.ok(imageData.data instanceof Uint8ClampedArray);
    this.operations.push({
      kind: 'putImageData',
      x,
      y,
      alpha: this.globalAlpha,
      data: new Uint8ClampedArray(imageData.data),
    });
  }

  clearRect(x: number, y: number, width: number, height: number): void {
    this.operations.push({ kind: 'clearRect', x, y, width, height, alpha: this.globalAlpha });
  }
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

test('onion-skin draws the whitebox base at globalAlpha 0.5 beneath the current frame', () => {
  const bundle = comparisonBundle();
  const current = compileV2Bundle(bundle).character;
  const whitebox = buildWhiteboxCharacter(bundle);
  const currentFrame = current.frames.ext_slash!.frames[0]!;
  const baseFrame = whitebox.frames.ext_slash!.frames[0]!;
  const context = new RecordingContext();

  drawComparison(context, {
    mode: 'onion-skin',
    currentFrame,
    baseFrame,
  });

  assert.deepEqual(context.operations.map((operation) => operation.kind), [
    'createImageData',
    'putImageData',
    'createImageData',
    'putImageData',
  ]);
  const [baseCreate, basePut, currentCreate, currentPut] = context.operations;
  assert.equal(baseCreate!.width, 64);
  assert.equal(baseCreate!.height, 64);
  assert.equal(baseCreate!.alpha, 0.5);
  assert.equal(basePut!.x, 0);
  assert.equal(basePut!.y, 0);
  assert.equal(basePut!.alpha, 0.5);
  assert.deepEqual(basePut!.data, baseFrame.rgba);
  assert.equal(currentCreate!.width, 64);
  assert.equal(currentCreate!.height, 64);
  assert.equal(currentCreate!.alpha, 1);
  assert.equal(currentPut!.x, 0);
  assert.equal(currentPut!.y, 0);
  assert.equal(currentPut!.alpha, 1);
  assert.deepEqual(currentPut!.data, currentFrame.rgba);
  assert.equal(context.globalAlpha, 1);
});

test('side-by-side draws two fixed 64x64 frames at x=0 and x=64', () => {
  const bundle = comparisonBundle();
  const current = compileV2Bundle(bundle).character;
  const whitebox = buildWhiteboxCharacter(bundle);
  const currentFrame = current.frames.ext_slash!.frames[0]!;
  const baseFrame = whitebox.frames.ext_slash!.frames[0]!;
  const context = new RecordingContext();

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
  assert.equal(firstPut!.alpha, 1);
  assert.deepEqual(firstPut!.data, currentFrame.rgba);
  assert.equal(secondCreate!.width, 64);
  assert.equal(secondCreate!.height, 64);
  assert.equal(secondPut!.x, 64);
  assert.equal(secondPut!.y, 0);
  assert.equal(secondPut!.alpha, 1);
  assert.deepEqual(secondPut!.data, baseFrame.rgba);
  assert.equal(context.operations.some((operation) => operation.kind === 'clearRect'), false);
});

test('comparison modes expose fixed canvas geometry and reject unknown modes', () => {
  assert.deepEqual([...COMPARE_MODES], ['onion-skin', 'side-by-side']);
  assert.deepEqual(comparisonCanvasSize('onion-skin'), { width: 64, height: 64 });
  assert.deepEqual(comparisonCanvasSize('side-by-side'), { width: 128, height: 64 });
  assert.throws(() => comparisonCanvasSize('overlay'), /unknown comparison mode/i);
  assert.throws(
    () => drawComparison(new RecordingContext(), {
      mode: 'overlay',
      currentFrame: compileV2Bundle(baseBundle()).character.frames.idle!.frames[0]!,
      baseFrame: compileV2Bundle(baseBundle()).character.frames.idle!.frames[0]!,
    }),
    /unknown comparison mode/i,
  );
});

test('compare and app keep comparison browser-only and delegate all pixels to drawFrame', async () => {
  const [compareSource, appSource] = await Promise.all([
    readFile(new URL('../assets/compare.js', import.meta.url), 'utf8'),
    readFile(new URL('../assets/app.js', import.meta.url), 'utf8'),
  ]);
  for (const source of [compareSource, appSource]) {
    assert.doesNotMatch(source, /\bfrom\s+['"]node:|\brequire\(|\bimport\s*\(\s*['"]node:/);
    assert.doesNotMatch(source, /\bfetch\(|XMLHttpRequest|WebSocket|EventSource|\/api\//);
    assert.doesNotMatch(source, /sessionStorage|localStorage|Authorization/);
    assert.doesNotMatch(source, /\b(putImageData|createImageData|getImageData|fillRect)\b/);
  }
  assert.doesNotMatch(compareSource, /\b(document|window)\b/);
  assert.match(compareSource, /\bdrawFrame\s*\(/);
  assert.match(compareSource, /compileV2Bundle\(bundle,\s*\{\s*hideEquipment:\s*true\s*\}\)/);
  assert.match(appSource, /\bdrawComparison\(/);
  assert.match(appSource, /\bbuildWhiteboxCharacter\(/);
  assert.match(appSource, /\bcomparisonCanvasSize\(/);
});
