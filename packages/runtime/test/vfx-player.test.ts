import test from 'node:test';
import assert from 'node:assert/strict';

import {
  encodeRigIndices,
  resolveActiveVfx,
  type PaletteLutSet,
  type Rgb,
  type VfxAsset,
  type VfxBank,
  type VfxRef,
} from '../src/index.ts';
import { getCachedVfxIndices } from '../src/vfx-player.ts';

const PALETTE: Rgb[] = [[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 255]];
const LUTS: PaletteLutSet = {
  original: PALETTE,
  ember: [[255, 0, 255], [255, 255, 0], [0, 255, 255], [0, 0, 0]],
  frost: [[100, 0, 200], [0, 100, 200], [0, 200, 100], [0, 0, 0]],
  forest: [[20, 180, 40], [180, 160, 20], [20, 80, 180], [0, 0, 0]],
};

function makeAsset(overrides: Partial<VfxAsset> = {}): VfxAsset {
  const encoded = encodeRigIndices(Uint8Array.from([0, 1, 2, 3, 3, 2, 1, 0]), 'rle-b64/1');
  return {
    schemaVersion: 'vfx-asset/1',
    id: 'test_arc',
    label: 'Test Arc',
    frameDurationMs: 100,
    loop: false,
    cell: 2,
    strip: {
      width: 4,
      height: 2,
      transparentIndex: 3,
      codec: 'rle-b64/1',
      indices: encoded.data,
      palette: PALETTE,
      groups: ['glow', 'core', 'accent', 'outline'],
      luts: structuredClone(LUTS),
    },
    ...overrides,
  };
}

function makeBank(asset: VfxAsset = makeAsset()): VfxBank {
  return { schemaVersion: 'vfx-bank/1', assets: { [asset.id]: asset } };
}

function makeRef(overrides: Partial<VfxRef> = {}): VfxRef {
  return { vfxId: 'test_arc', layer: 'front', triggerFrame: 1, ...overrides };
}

test('resolveActiveVfx returns a validated asset frame with ref placement metadata', () => {
  const asset = makeAsset();
  const resolved = resolveActiveVfx(makeBank(asset), 'attack', 1, 'R', [
    makeRef({ offset: { x: 2, y: -1 }, anchor: 'hand_R' }),
  ]);

  assert.equal(resolved.length, 1);
  assert.equal(resolved[0]!.asset, asset);
  assert.equal(resolved[0]!.frameIndex, 0);
  assert.equal(resolved[0]!.layer, 'front');
  assert.deepEqual(resolved[0]!.offset, { x: 2, y: -1 });
  assert.equal(resolved[0]!.anchor, 'hand_R');
  assert.equal(resolved[0]!.mirrored, false);
});

test('resolveActiveVfx rejects malformed bank envelopes', () => {
  const mutations: Array<[string, (bank: VfxBank) => void]> = [
    ['wrong schema', (bank) => { Reflect.set(bank, 'schemaVersion', 'vfx-bank/0'); }],
    ['missing assets', (bank) => { Reflect.deleteProperty(bank, 'assets'); }],
    ['array assets', (bank) => { Reflect.set(bank, 'assets', []); }],
  ];

  for (const [name, mutate] of mutations) {
    const bank = makeBank();
    mutate(bank);
    assert.throws(() => resolveActiveVfx(bank, 'attack', 1, 'R', [makeRef()]), name);
  }
});

test('resolveActiveVfx rejects malformed assets and compact strips', () => {
  const mutations: Array<[string, (asset: VfxAsset) => void]> = [
    ['wrong asset schema', (asset) => { Reflect.set(asset, 'schemaVersion', 'vfx-asset/0'); }],
    ['empty id', (asset) => { asset.id = ''; }],
    ['empty label', (asset) => { asset.label = ''; }],
    ['zero duration', (asset) => { asset.frameDurationMs = 0; }],
    ['non-finite duration', (asset) => { asset.frameDurationMs = Number.NaN; }],
    ['non-boolean loop', (asset) => { Reflect.set(asset, 'loop', 'yes'); }],
    ['zero cell', (asset) => { asset.cell = 0; }],
    ['fractional cell', (asset) => { asset.cell = 1.5; }],
    ['non-rle codec', (asset) => { Reflect.set(asset.strip, 'codec', 'raw-b64/1'); }],
    ['wrong strip width', (asset) => { asset.strip.width = 3; }],
    ['wrong strip height', (asset) => { asset.strip.height = 3; }],
    ['transparent index outside palette', (asset) => { asset.strip.transparentIndex = 4; }],
    ['empty palette', (asset) => { asset.strip.palette = []; }],
    ['invalid semantic group', (asset) => { Reflect.set(asset.strip.groups, 0, 'particle'); }],
    ['short LUT', (asset) => { asset.strip.luts.ember = []; }],
    ['truncated rle payload', (asset) => { asset.strip.indices = 'AA=='; }],
  ];

  for (const [name, mutate] of mutations) {
    const asset = makeAsset();
    mutate(asset);
    const bank = makeBank(asset);
    assert.throws(() => resolveActiveVfx(bank, 'attack', 1, 'R', [makeRef()]), name);
  }
});

test('resolveActiveVfx rejects malformed refs', () => {
  const mutations: Array<[string, (ref: VfxRef) => void]> = [
    ['empty vfx id', (ref) => { ref.vfxId = ''; }],
    ['invalid layer', (ref) => { Reflect.set(ref, 'layer', 'middle'); }],
    ['negative trigger', (ref) => { ref.triggerFrame = -1; }],
    ['fractional trigger', (ref) => { ref.triggerFrame = 1.5; }],
    ['non-finite trigger', (ref) => { ref.triggerFrame = Number.NaN; }],
    ['end before trigger', (ref) => { ref.endFrame = 0; }],
    ['fractional end', (ref) => { ref.endFrame = 2.5; }],
    ['non-finite offset', (ref) => { ref.offset = { x: Number.POSITIVE_INFINITY, y: 0 }; }],
    ['non-finite point anchor', (ref) => { ref.anchor = { x: 0, y: Number.NaN }; }],
    ['invalid anchor shape', (ref) => { Reflect.set(ref, 'anchor', 42); }],
  ];

  for (const [name, mutate] of mutations) {
    const ref = makeRef();
    mutate(ref);
    assert.throws(() => resolveActiveVfx(makeBank(), 'attack', 1, 'R', [ref]), name);
  }
});

test('resolveActiveVfx treats missing banks, refs and assets as a no-op', () => {
  assert.deepEqual(resolveActiveVfx(undefined, 'attack', 1, 'R', [makeRef()]), []);
  assert.deepEqual(resolveActiveVfx(makeBank(), 'attack', 1, 'R'), []);
  assert.deepEqual(resolveActiveVfx(makeBank(), 'attack', 1, 'R', []), []);
  assert.deepEqual(resolveActiveVfx(makeBank(), 'attack', 1, 'R', [makeRef({ vfxId: 'missing' })]), []);
});

test('resolveActiveVfx includes trigger and end frames and excludes frames outside the range', () => {
  const bank = makeBank();
  const refs = [makeRef({ triggerFrame: 1, endFrame: 2 })];

  assert.deepEqual(resolveActiveVfx(bank, 'attack', 0, 'R', refs), []);
  assert.equal(resolveActiveVfx(bank, 'attack', 1, 'R', refs)[0]!.frameIndex, 0);
  assert.equal(resolveActiveVfx(bank, 'attack', 2, 'R', refs)[0]!.frameIndex, 1);
  assert.deepEqual(resolveActiveVfx(bank, 'attack', 3, 'R', refs), []);
});

test('resolveActiveVfx selects looping frames modulo frame count and clamps non-looping frames', () => {
  const looping = makeBank(makeAsset({ loop: true }));
  const once = makeBank(makeAsset({ loop: false }));
  const refs = [makeRef({ triggerFrame: 1 })];

  assert.equal(resolveActiveVfx(looping, 'attack', 5, 'R', refs)[0]!.frameIndex, 0);
  assert.equal(resolveActiveVfx(looping, 'attack', 6, 'R', refs)[0]!.frameIndex, 1);
  assert.equal(resolveActiveVfx(once, 'attack', 5, 'R', refs)[0]!.frameIndex, 1);
  assert.deepEqual(resolveActiveVfx(once, 'attack', 0, 'R', refs), []);
});

test('resolveActiveVfx marks L, W, SW, and NW as mirrored', () => {
  for (const direction of ['L', 'W', 'SW', 'NW']) {
    assert.equal(resolveActiveVfx(makeBank(), 'attack', 1, direction, [makeRef()])[0]!.mirrored, true, direction);
  }
  for (const direction of ['R', 'E', 'SE', 'NE', 'S', 'N']) {
    assert.equal(resolveActiveVfx(makeBank(), 'attack', 1, direction, [makeRef()])[0]!.mirrored, false, direction);
  }
});

test('resolveActiveVfx reuses validated assets and decoded indices for one immutable bank', () => {
  const asset = makeAsset();
  const encoded = asset.strip.indices;
  let indexReads = 0;
  let labelReads = 0;
  Object.defineProperty(asset.strip, 'indices', {
    configurable: true,
    get() {
      indexReads += 1;
      return encoded;
    },
  });
  Object.defineProperty(asset, 'label', {
    configurable: true,
    get() {
      labelReads += 1;
      return 'Test Arc';
    },
  });
  const bank = makeBank(asset);

  const first = resolveActiveVfx(bank, 'attack', 1, 'R', [makeRef()]);
  const firstIndexReads = indexReads;
  const firstLabelReads = labelReads;
  const cachedIndices = getCachedVfxIndices(asset);
  assert.equal(first[0]!.asset, asset);
  assert.ok(cachedIndices instanceof Uint8Array, 'validation stores decoded indices');
  assert.deepEqual([...cachedIndices], [0, 1, 2, 3, 3, 2, 1, 0]);

  const second = resolveActiveVfx(bank, 'attack', 1, 'R', [makeRef()]);
  assert.equal(second[0]!.asset, asset);
  assert.equal(indexReads, firstIndexReads, 'cached bank does not re-read or redecode the strip');
  assert.equal(labelReads, firstLabelReads, 'cached bank does not revalidate its asset');
  assert.equal(getCachedVfxIndices(asset), cachedIndices, 'decoded indices keep the same cached buffer');
});

test('resolveActiveVfx does not cache failed first-use validation', () => {
  const asset = makeAsset();
  const bank = makeBank(asset);
  asset.strip.indices = 'AA==';

  assert.throws(() => resolveActiveVfx(bank, 'attack', 1, 'R', [makeRef()]), /invalid VFX|rle-b64/);
  assert.equal(getCachedVfxIndices(asset), undefined, 'failed validation leaves no decoded cache entry');
  assert.throws(() => resolveActiveVfx(bank, 'attack', 1, 'R', [makeRef()]), /invalid VFX|rle-b64/);

  asset.strip.indices = makeAsset().strip.indices;
  assert.equal(resolveActiveVfx(bank, 'attack', 1, 'R', [makeRef()])[0]!.asset, asset, 'fixed bank validates on retry');
});
