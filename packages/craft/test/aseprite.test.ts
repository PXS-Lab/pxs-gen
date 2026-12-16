import assert from 'node:assert/strict';
import test from 'node:test';
import { deflateSync } from 'node:zlib';

import { SCHEMA_VERSION } from '@pxs-gen/protocol';
import type { ActionEvent, CharacterBundle, RGBA } from '@pxs-gen/protocol';

import {
  AsepriteError,
  encodeAseprite,
  exportBundleAseprite,
  importAsepriteParts,
  parseAseprite,
  type AsepriteDocument,
  type AsepriteErrorCode,
} from '../src/index.ts';
import {
  CHUNK_CEL,
  CHUNK_LAYER,
  CHUNK_PALETTE,
  CHUNK_TAGS,
  CHUNK_USER_DATA,
  buildAseprite,
  chunk,
  concatBytes,
  linkedCelChunk,
  rawCelChunk,
  solidPixels,
  tilemapCelChunk,
  u16,
  u32,
  zeros,
  zlibCelChunk,
  type FixtureTag,
} from './helpers/ase-builder.ts';

function expectCode(code: AsepriteErrorCode, fn: () => unknown): void {
  assert.throws(fn, (error: unknown) => {
    assert.ok(error instanceof AsepriteError, `expected AsepriteError, got ${String(error)}`);
    assert.equal(error.code, code);
    return true;
  });
}

function rgbaBytes(...colors: RGBA[]): Uint8Array {
  const out = new Uint8Array(colors.length * 4);
  colors.forEach((color, index) => out.set(color, index * 4));
  return out;
}

function readChunkTypes(bytes: Uint8Array): number[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const frames = view.getUint16(6, true);
  const types: number[] = [];
  let offset = 128;
  for (let frame = 0; frame < frames; frame += 1) {
    const frameSize = view.getUint32(offset, true);
    const oldChunks = view.getUint16(offset + 6, true);
    const newChunks = view.getUint32(offset + 12, true);
    const count = newChunks !== 0 ? newChunks : oldChunks;
    let pos = offset + 16;
    const frameEnd = offset + frameSize;
    while (pos < frameEnd && types.length < 1000) {
      const size = view.getUint32(pos, true);
      if (size < 6 || pos + size > frameEnd) break;
      types.push(view.getUint16(pos + 4, true));
      pos += size;
      if (count === 0) break;
    }
    offset = frameEnd;
  }
  return types;
}

test('parseAseprite reads palette, layers, tags, user data, raw/linked/zlib cels and skips unknown chunks', () => {
  const bodyPixels = rgbaBytes([200, 10, 20, 255], [20, 210, 30, 128], [0, 0, 0, 0], [9, 8, 7, 255]);
  const headPixel = rgbaBytes([250, 240, 10, 255]);
  const events: ActionEvent[] = [{ id: 'hit', atMs: 40, type: 'hitstop', payload: { durationMs: 60 } }];
  const tags: FixtureTag[] = [
    { name: 'idle', from: 0, to: 1, direction: 0, repeat: 1, userData: { 'pxs.events': events } },
  ];
  const bytes = buildAseprite({
    width: 4,
    height: 4,
    palette: [
      { rgba: [10, 20, 30, 255], name: '__outline.0' },
      { rgba: [100, 120, 140, 255], name: 'body.2' },
      { rgba: [9, 8, 7, 255], name: 'body.2#090807' },
    ],
    layers: [
      {
        name: 'body',
        opacity: 255,
        blendMode: 0,
        userData: { 'pxs.anchor': [1, 1], 'pxs.socket': 'torso', 'pxs.part': 'body' },
      },
      { name: 'head', userData: { 'pxs.anchor': [2, 0], 'pxs.socket': 'head', 'pxs.part': 'head' } },
    ],
    frames: [
      {
        durationMs: 80,
        cels: [
          rawCelChunk({ layerIndex: 0, x: 1, y: 1, width: 2, height: 2, pixels: bodyPixels }),
          zlibCelChunk({ layerIndex: 1, x: 3, y: 3, width: 1, height: 1, pixels: headPixel }),
        ],
        extraChunks: [
          chunk(0x2006, Uint8Array.of(1, 2, 3)),
          chunk(0x2012, Uint8Array.of(4, 5)),
          chunk(0x9999, zeros(7)),
        ],
      },
      {
        durationMs: 120,
        cels: [linkedCelChunk({ layerIndex: 0, x: 1, y: 1, linkedFrame: 0 })],
      },
    ],
    tags,
  });

  const doc = parseAseprite(bytes);
  assert.equal(doc.width, 4);
  assert.equal(doc.height, 4);
  assert.deepEqual(doc.palette, [
    { index: 0, rgba: [10, 20, 30, 255], name: '__outline.0' },
    { index: 1, rgba: [100, 120, 140, 255], name: 'body.2' },
    { index: 2, rgba: [9, 8, 7, 255], name: 'body.2#090807' },
  ]);
  assert.equal(doc.layers.length, 2);
  assert.equal(doc.layers[0].name, 'body');
  assert.equal(doc.layers[0].opacity, 255);
  assert.equal(doc.layers[0].blendMode, 0);
  assert.equal(doc.layers[0].visible, true);
  assert.deepEqual(doc.layers[0].userData, { 'pxs.anchor': [1, 1], 'pxs.socket': 'torso', 'pxs.part': 'body' });
  assert.equal(doc.layers[1].name, 'head');
  assert.deepEqual(doc.layers[1].userData, { 'pxs.anchor': [2, 0], 'pxs.socket': 'head', 'pxs.part': 'head' });
  assert.equal(doc.frames.length, 2);
  assert.equal(doc.frames[0].durationMs, 80);
  assert.equal(doc.frames[0].cels.length, 2);
  const raw = doc.frames[0].cels[0];
  assert.equal(raw.layerIndex, 0);
  assert.equal(raw.x, 1);
  assert.equal(raw.y, 1);
  assert.equal(raw.width, 2);
  assert.equal(raw.height, 2);
  assert.deepEqual([...raw.pixels], [...bodyPixels]);
  const inflated = doc.frames[0].cels[1];
  assert.equal(inflated.layerIndex, 1);
  assert.equal(inflated.x, 3);
  assert.equal(inflated.y, 3);
  assert.equal(inflated.width, 1);
  assert.equal(inflated.height, 1);
  assert.deepEqual([...inflated.pixels], [...headPixel]);
  assert.equal(doc.frames[1].durationMs, 120);
  assert.equal(doc.frames[1].cels.length, 1);
  const linked = doc.frames[1].cels[0];
  assert.equal(linked.layerIndex, 0);
  assert.equal(linked.x, 1);
  assert.equal(linked.y, 1);
  assert.equal(linked.width, 2);
  assert.equal(linked.height, 2);
  assert.deepEqual([...linked.pixels], [...bodyPixels]);
  assert.notEqual(linked.pixels, raw.pixels);
  assert.deepEqual(doc.tags, [
    { name: 'idle', from: 0, to: 1, direction: 0, repeat: 1, userData: { 'pxs.events': events } },
  ]);
});

test('encodeAseprite writes canonical chunk order, raw cels and deterministic bytes that round-trip', () => {
  const doc: AsepriteDocument = {
    width: 4,
    height: 4,
    layers: [
      { name: 'body', opacity: 255, blendMode: 0, visible: true, userData: { 'pxs.anchor': [1, 0], 'pxs.socket': 'torso', 'pxs.part': 'body' } },
      { name: 'head', opacity: 255, blendMode: 0, visible: true, userData: { 'pxs.anchor': [0, 0], 'pxs.socket': 'head', 'pxs.part': 'head' } },
    ],
    frames: [
      {
        durationMs: 90,
        cels: [
          { layerIndex: 0, x: 1, y: 1, width: 1, height: 1, pixels: rgbaBytes([1, 2, 3, 255]) },
          { layerIndex: 1, x: 2, y: 2, width: 1, height: 1, pixels: rgbaBytes([4, 5, 6, 200]) },
        ],
      },
      {
        durationMs: 110,
        cels: [{ layerIndex: 1, x: 0, y: 0, width: 2, height: 1, pixels: rgbaBytes([7, 8, 9, 255], [0, 0, 0, 0]) }],
      },
    ],
    tags: [
      { name: 'attack', from: 0, to: 1, direction: 0, repeat: 1, userData: { 'pxs.events': [{ id: 'hit', atMs: 50, type: 'hit' }] } },
    ],
    palette: [
      { index: 0, rgba: [10, 20, 30, 255], name: '__outline.0' },
      { index: 1, rgba: [100, 120, 140, 255], name: 'body.2' },
      { index: 2, rgba: [1, 2, 3, 255], name: 'body.1#010203' },
    ],
  };

  const first = encodeAseprite(doc);
  const second = encodeAseprite(doc);
  assert.deepEqual([...first], [...second]);
  assert.equal(first.length, new DataView(first.buffer, first.byteOffset, first.byteLength).getUint32(0, true));

  const types = readChunkTypes(first);
  assert.deepEqual(types.slice(0, 8), [
    CHUNK_PALETTE,
    CHUNK_LAYER,
    CHUNK_USER_DATA,
    CHUNK_LAYER,
    CHUNK_USER_DATA,
    CHUNK_CEL,
    CHUNK_CEL,
    CHUNK_TAGS,
  ]);
  assert.equal(types[8], CHUNK_USER_DATA);
  assert.equal(types[9], CHUNK_CEL);

  const parsed = parseAseprite(first);
  assert.equal(parsed.width, 4);
  assert.equal(parsed.height, 4);
  assert.deepEqual(parsed.layers, doc.layers);
  assert.deepEqual(parsed.palette, doc.palette);
  assert.deepEqual(parsed.tags, doc.tags);
  assert.equal(parsed.frames.length, 2);
  assert.equal(parsed.frames[0].durationMs, 90);
  assert.equal(parsed.frames[1].durationMs, 110);
  parsed.frames.forEach((frame, frameIndex) => {
    const expected = doc.frames[frameIndex];
    assert.equal(frame.cels.length, expected.cels.length);
    frame.cels.forEach((cel, celIndex) => {
      const target = expected.cels[celIndex];
      assert.equal(cel.layerIndex, target.layerIndex);
      assert.equal(cel.x, target.x);
      assert.equal(cel.y, target.y);
      assert.equal(cel.width, target.width);
      assert.equal(cel.height, target.height);
      assert.deepEqual([...cel.pixels], [...target.pixels]);
    });
  });

  const reencoded = encodeAseprite(parsed);
  assert.deepEqual([...reencoded], [...first]);
});

function sampleBundle(): CharacterBundle {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: 'unit-knight',
    rig: {
      id: 'unit-knight.rig',
      referenceHeight: 1,
      facing: { mode: '4dir', canonicalDirection: 'e' },
      sockets: {
        root: { pivot: [0, 0, 0] },
        torso: { parent: 'root', pivot: [0, 0.4, 0] },
        head: { parent: 'torso', pivot: [0, 0.4, 0] },
      },
      slots: {
        torso: { socket: 'torso', group: 'body' },
        head: { socket: 'head', group: 'body' },
      },
      extensions: {
        'pxs.rig2d': {
          defaultProjection: { cellWidth: 16, cellHeight: 16, groundY: 15, pixelsPerUnit: 8 },
          batches: [{ id: 'torso', slots: ['torso'] }, { id: 'head', slots: ['head'] }],
        },
      },
    },
    palette: {
      id: 'unit',
      name: 'Unit palette',
      slots: {
        torso: { baseColor: [100, 120, 140, 255] },
        head: { baseColor: [200, 150, 100, 255] },
      },
      extensions: {
        'pxs.shading2d': { ink: [10, 20, 30, 255], defaultOutlineStyle: 'classic_ink' },
      },
    },
    parts: {
      torso: {
        id: 'torso',
        name: 'Torso',
        slot: 'torso',
        representations: {
          'pxs-2d': {
            anchor: [2, 3],
            symbols: {
              a: { kind: 'color', slot: 'torso', shade: 2 },
              b: { kind: 'color', slot: 'torso', shade: 4 },
              c: { kind: 'color', slot: 'torso', shade: 2, rgba: [9, 8, 7, 255] },
            },
            grid: ['ab', '.c'],
          },
        },
      },
      head: {
        id: 'head',
        name: 'Head',
        slot: 'head',
        representations: {
          'pxs-2d': {
            anchor: [1, 1],
            symbols: {
              d: { kind: 'color', slot: 'head', shade: 3 },
              e: { kind: 'ink' },
            },
            grid: ['de'],
          },
        },
      },
    },
    actions: {
      idle: {
        id: 'idle',
        priority: 1,
        loop: true,
        clipId: 'idle',
        events: [{ id: 'breath', atMs: 100, type: 'custom_action', payload: { kind: 'hitstop', durationMs: 40 } }],
      },
    },
    clips: {
      idle: {
        id: 'idle',
        loop: true,
        frames: [
          { durationMs: 100, sockets: {} },
          { durationMs: 120, sockets: {} },
        ],
      },
    },
    equipment: { torso: 'torso', head: 'head' },
  };
}

test('exportBundleAseprite maps layers, cels, palette names, tags/events and is deterministic', () => {
  const bundle = sampleBundle();
  const snapshot = structuredClone(bundle);
  const first = exportBundleAseprite(bundle, { actionId: 'idle' });
  const second = exportBundleAseprite(bundle, { actionId: 'idle' });
  assert.deepEqual([...first], [...second]);
  assert.deepEqual(bundle, snapshot);

  const doc = parseAseprite(first);
  assert.equal(doc.width, 16);
  assert.equal(doc.height, 16);
  assert.deepEqual(doc.layers.map((layer) => layer.name), ['torso', 'head']);
  assert.deepEqual(doc.layers[0].userData, { 'pxs.anchor': [2, 3], 'pxs.socket': 'torso', 'pxs.part': 'torso' });
  assert.deepEqual(doc.layers[1].userData, { 'pxs.anchor': [1, 1], 'pxs.socket': 'head', 'pxs.part': 'head' });
  assert.equal(doc.frames.length, 2);
  assert.deepEqual(doc.frames.map((frame) => frame.durationMs), [100, 120]);

  const torsoCel = doc.frames[0].cels.find((cel) => cel.layerIndex === 0);
  assert.ok(torsoCel);
  assert.equal(torsoCel.x, 6);
  assert.equal(torsoCel.y, 9);
  assert.equal(torsoCel.width, 2);
  assert.equal(torsoCel.height, 2);
  // Row 0: mid shade (2), highlight shade (4); row 1: transparent, adaptive explicit rgba.
  assert.deepEqual([...torsoCel.pixels.slice(0, 4)], [100, 120, 140, 255]);
  assert.deepEqual([...torsoCel.pixels.slice(4, 8)], [192, 192, 179, 255]);
  assert.deepEqual([...torsoCel.pixels.slice(8, 12)], [0, 0, 0, 0]);
  assert.deepEqual([...torsoCel.pixels.slice(12, 16)], [9, 8, 7, 255]);

  const headCel = doc.frames[0].cels.find((cel) => cel.layerIndex === 1);
  assert.ok(headCel);
  assert.equal(headCel.x, 7);
  assert.equal(headCel.y, 8);
  assert.equal(headCel.width, 2);
  assert.equal(headCel.height, 1);
  assert.deepEqual([...headCel.pixels.slice(0, 4)], [217, 180, 137, 255]);
  assert.deepEqual([...headCel.pixels.slice(4, 8)], [10, 20, 30, 255]);

  const names = doc.palette.map((entry) => entry.name);
  for (const expected of ['torso.0', 'torso.1', 'torso.2', 'torso.3', 'torso.4', 'torso.5', 'head.2', '__outline.0', 'torso.2#090807']) {
    assert.ok(names.includes(expected), `missing palette entry ${expected}`);
  }

  assert.equal(doc.tags.length, 1);
  assert.equal(doc.tags[0].name, 'idle');
  assert.equal(doc.tags[0].from, 0);
  assert.equal(doc.tags[0].to, 1);
  assert.equal(doc.tags[0].direction, 0);
  assert.equal(doc.tags[0].repeat, 1);
  assert.deepEqual(doc.tags[0].userData, {
    'pxs.events': [{ id: 'breath', atMs: 100, type: 'custom_action', payload: { kind: 'hitstop', durationMs: 40 } }],
  });
});

test('importAsepriteParts round-trips parts, adaptive symbols, palette, clips and action events without mutation', () => {
  const bundle = sampleBundle();
  const bytes = exportBundleAseprite(bundle, { actionId: 'idle' });
  const doc = parseAseprite(bytes);
  const baseSnapshot = structuredClone(bundle);
  const docSnapshot = structuredClone(doc);

  const imported = importAsepriteParts(doc, { base: bundle, mode: 'replace' });
  assert.deepEqual(bundle, baseSnapshot);
  assert.deepEqual(doc, docSnapshot);
  assert.deepEqual(imported.warnings, []);

  const torso = imported.parts.find((part) => part.id === 'torso');
  const head = imported.parts.find((part) => part.id === 'head');
  assert.ok(torso && head);
  assert.equal(torso.slot, 'torso');
  assert.equal(head.slot, 'head');
  const torsoPayload = torso.representations['pxs-2d'] as { anchor: [number, number]; grid: string[]; symbols: Record<string, unknown> };
  assert.deepEqual(torsoPayload.anchor, [2, 3]);
  assert.deepEqual(torsoPayload.grid, ['ab', '.c']);
  assert.deepEqual(torsoPayload.symbols.c, { kind: 'color', slot: 'torso', shade: 2, rgba: [9, 8, 7, 255] });
  const headPayload = head.representations['pxs-2d'] as { anchor: [number, number]; grid: string[] };
  assert.deepEqual(headPayload.anchor, [1, 1]);
  assert.deepEqual(headPayload.grid, ['de']);

  const clip = imported.clips.find((entry) => entry.id === 'idle');
  assert.ok(clip);
  assert.equal(clip.loop, true);
  assert.deepEqual(clip.frames.map((frame) => frame.durationMs), [100, 120]);
  assert.equal(imported.actions.length, 1);
  assert.equal(imported.actions[0].id, 'idle');
  assert.deepEqual(imported.actions[0].events, bundle.actions.idle.events);
  assert.deepEqual(imported.paletteSlots.torso.baseColor, [100, 120, 140, 255]);
  assert.deepEqual(imported.paletteSlots.head.baseColor, [200, 150, 100, 255]);
});

test('mirrored facing round-trips canonical pixels and anchor without corrupting x', () => {
  const bundle = sampleBundle();
  const rig2d = bundle.rig.extensions?.['pxs.rig2d'] as { facingMirrors?: Record<string, boolean> };
  rig2d.facingMirrors = { w: true };
  const bytes = exportBundleAseprite(bundle, { actionId: 'idle', facing: 'w' });
  const doc = parseAseprite(bytes);
  const torsoCel = doc.frames[0].cels.find((cel) => cel.layerIndex === 0);
  assert.ok(torsoCel);
  assert.equal(torsoCel.x, 16 - 6 - 2);
  assert.deepEqual([...torsoCel.pixels.slice(0, 4)], [192, 192, 179, 255]);
  assert.deepEqual([...torsoCel.pixels.slice(4, 8)], [100, 120, 140, 255]);
  assert.deepEqual([...torsoCel.pixels.slice(8, 12)], [9, 8, 7, 255]);
  assert.deepEqual([...torsoCel.pixels.slice(12, 16)], [0, 0, 0, 0]);
  const imported = importAsepriteParts(doc, { base: bundle, mode: 'replace' });
  const torso = imported.parts.find((part) => part.id === 'torso');
  assert.ok(torso);
  const payload = torso.representations['pxs-2d'] as { anchor: [number, number]; grid: string[] };
  assert.deepEqual(payload.anchor, [2, 3]);
  assert.deepEqual(payload.grid, ['ab', '.c']);
  const head = imported.parts.find((part) => part.id === 'head');
  assert.ok(head);
  assert.deepEqual((head.representations['pxs-2d'] as { grid: string[] }).grid, ['de']);
});

test('palette export keeps slot baseColor independent of part slotColorOverrides', () => {
  const bundle = sampleBundle();
  bundle.parts.torso.slotColorOverrides = { torso: { baseColor: [255, 0, 0, 255] } };
  const doc = parseAseprite(exportBundleAseprite(bundle, { actionId: 'idle' }));
  const torsoMid = doc.palette.find((entry) => entry.name === 'torso.2');
  assert.deepEqual(torsoMid?.rgba, [100, 120, 140, 255]);
  const torsoCel = doc.frames[0].cels.find((cel) => cel.layerIndex === 0);
  assert.ok(torsoCel);
  assert.deepEqual([...torsoCel.pixels.slice(0, 4)], [255, 0, 0, 255], 'override still colors exported pixels');
  const imported = importAsepriteParts(doc, { base: bundle, mode: 'replace' });
  assert.deepEqual(imported.paletteSlots.torso.baseColor, [100, 120, 140, 255]);
});

test('export/import preserves per-pose variants keyed <action>.<frame>@<direction>', () => {
  const bundle = sampleBundle();
  const torso = bundle.parts.torso;
  const torsoPayload = torso.representations['pxs-2d'] as {
    anchor: [number, number];
    symbols: Record<string, unknown>;
    grid: string[];
    variants: Record<string, { anchor: [number, number]; grid: string[] }>;
  };
  torsoPayload.grid = ['..'];
  torsoPayload.variants = {
    'idle.0@e': { anchor: [2, 3], grid: ['ab'] },
    'idle.1@e': { anchor: [1, 1], grid: ['ba', 'a.'] },
  };
  bundle.clips.idle.frames = [
    { durationMs: 70, sockets: { torso: { pose: 'idle.0@e' }, head: { pose: 'idle.0@e' } } },
    { durationMs: 90, sockets: { torso: { pose: 'idle.1@e' }, head: { pose: 'idle.1@e' } } },
  ];
  const headPayload = bundle.parts.head.representations['pxs-2d'] as {
    anchor: [number, number];
    symbols: Record<string, unknown>;
    grid: string[];
    variants: Record<string, { anchor: [number, number]; grid: string[] }>;
  };
  headPayload.variants = {
    'idle.0@e': { anchor: [1, 1], grid: ['de'] },
    'idle.1@e': { anchor: [1, 1], grid: ['ed'] },
  };
  bundle.actions.idle.loop = false;

  const bytes = exportBundleAseprite(bundle, { actionId: 'idle', facing: 'e' });
  const doc = parseAseprite(bytes);
  assert.equal(doc.tags[0].repeat, 0);
  const imported = importAsepriteParts(doc, { base: bundle, mode: 'replace' });
  const importedTorso = imported.parts.find((part) => part.id === 'torso');
  assert.ok(importedTorso);
  const payload = importedTorso.representations['pxs-2d'] as {
    grid: string[];
    variants: Record<string, { anchor: [number, number]; grid: string[] }>;
  };
  assert.deepEqual(payload.grid, ['..']);
  assert.deepEqual(payload.variants['idle.0@e'], { anchor: [2, 3], grid: ['ab'] });
  assert.deepEqual(payload.variants['idle.1@e'], { anchor: [1, 1], grid: ['ba', 'a.'] });
  const importedHead = imported.parts.find((part) => part.id === 'head');
  assert.ok(importedHead);
  const headImportedPayload = importedHead.representations['pxs-2d'] as {
    variants: Record<string, { anchor: [number, number]; grid: string[] }>;
  };
  assert.deepEqual(headImportedPayload.variants['idle.0@e'], { anchor: [1, 1], grid: ['de'] });
  assert.deepEqual(headImportedPayload.variants['idle.1@e'], { anchor: [1, 1], grid: ['ed'] });
});

test('missing layer user data yields anchor [0,0] and ASEPRITE_NO_METADATA warning', () => {
  const bundle = sampleBundle();
  const bytes = buildAseprite({
    width: 4,
    height: 4,
    includePalette: false,
    layers: [{ name: 'torso' }],
    frames: [
      {
        durationMs: 100,
        cels: [rawCelChunk({ layerIndex: 0, x: 0, y: 0, width: 1, height: 1, pixels: rgbaBytes([100, 120, 140, 255]) })],
      },
    ],
    tags: [{ name: 'idle', from: 0, to: 0 }],
  });
  const doc = parseAseprite(bytes);
  const imported = importAsepriteParts(doc, { base: bundle, mode: 'replace' });
  assert.ok(imported.warnings.includes('ASEPRITE_NO_METADATA:torso'));
  const torso = imported.parts.find((part) => part.id === 'torso');
  assert.ok(torso);
  const payload = torso.representations['pxs-2d'] as { anchor: [number, number] };
  assert.deepEqual(payload.anchor, [0, 0]);
});

test('refuses invalid, unsupported and mapping failures with exact codes', () => {
  // INVALID: truncated header.
  expectCode('ASEPRITE_INVALID', () => parseAseprite(new Uint8Array(12)));
  // INVALID: bad header magic.
  expectCode('ASEPRITE_INVALID', () => parseAseprite(buildAseprite({ magic: 0x1234 })));
  // INVALID: truncated frame body.
  const valid = buildAseprite({ frames: [{ durationMs: 50, cels: [rawCelChunk({ layerIndex: 0, x: 0, y: 0, width: 1, height: 1, pixels: solidPixels(1, 1, [1, 2, 3, 255]) })] }] });
  expectCode('ASEPRITE_INVALID', () => parseAseprite(valid.subarray(0, valid.length - 1)));
  // INVALID: chunk size < 6.
  expectCode('ASEPRITE_INVALID', () =>
    parseAseprite(buildAseprite({ frame0ExtraChunks: [chunk(0x9999, Uint8Array.of(1, 2), 4)] })),
  );
  // INVALID: chunk overruns bytesOnFrame.
  expectCode('ASEPRITE_INVALID', () =>
    parseAseprite(buildAseprite({
      frames: [{ durationMs: 50, cels: [rawCelChunk({ layerIndex: 0, x: 0, y: 0, width: 1, height: 1, pixels: solidPixels(1, 1, [1, 2, 3, 255]) })] }],
      frameOptions: [{ bytesOnFrame: 20 }],
    })),
  );
  // INVALID: cel outside canvas bounds.
  expectCode('ASEPRITE_INVALID', () =>
    parseAseprite(buildAseprite({
      width: 4,
      height: 4,
      frames: [{ cels: [rawCelChunk({ layerIndex: 0, x: 3, y: 3, width: 2, height: 2, pixels: solidPixels(2, 2, [1, 2, 3, 255]) })] }],
    })),
  );
  // INVALID: zlib inflate failure.
  expectCode('ASEPRITE_INVALID', () =>
    parseAseprite(buildAseprite({
      width: 4,
      height: 4,
      frames: [{ cels: [zlibCelChunk({ layerIndex: 0, x: 0, y: 0, width: 1, height: 1, pixels: solidPixels(1, 1, [1, 2, 3, 255]), compressed: Uint8Array.of(1, 2, 3) })] }],
    })),
  );
  // INVALID: zlib bomb exceeds declared cel size (maxOutputLength bounds inflation).
  expectCode('ASEPRITE_INVALID', () =>
    parseAseprite(buildAseprite({
      width: 4,
      height: 4,
      frames: [{
        cels: [zlibCelChunk({
          layerIndex: 0,
          x: 0,
          y: 0,
          width: 1,
          height: 1,
          pixels: solidPixels(1, 1, [1, 2, 3, 255]),
          compressed: deflateSync(new Uint8Array(1024 * 1024)),
        })],
      }],
    })),
  );
  // INVALID: unreasonable canvas dimensions are rejected before inflation.
  expectCode('ASEPRITE_INVALID', () => parseAseprite(buildAseprite({ width: 65535, height: 65535 })));
  // INVALID: unreasonable cel dimensions are rejected before inflation.
  expectCode('ASEPRITE_INVALID', () =>
    parseAseprite(buildAseprite({
      width: 64,
      height: 64,
      frames: [{
        cels: [zlibCelChunk({
          layerIndex: 0,
          x: 0,
          y: 0,
          width: 60000,
          height: 60000,
          pixels: solidPixels(1, 1, [1, 2, 3, 255]),
          compressed: deflateSync(new Uint8Array(1)),
        })],
      }],
    })),
  );
  // INVALID: invalid UTF-8 in user data.
  expectCode('ASEPRITE_INVALID', () =>
    parseAseprite(buildAseprite({ layers: [{ name: 'body', userDataBytes: Uint8Array.of(0xff, 0xfe) }] })),
  );
  // INVALID: palette index range out of bounds.
  expectCode('ASEPRITE_INVALID', () =>
    parseAseprite(buildAseprite({
      includePalette: false,
      frame0ExtraChunks: [chunk(CHUNK_PALETTE, concatBytes([u32(1), u32(0), u32(300), zeros(8), u16(0), Uint8Array.of(1, 2, 3, 255)]))],
    })),
  );
  // INVALID: linked cel references missing frame.
  expectCode('ASEPRITE_INVALID', () =>
    parseAseprite(buildAseprite({
      frames: [
        { durationMs: 50, cels: [] },
        { durationMs: 50, cels: [linkedCelChunk({ layerIndex: 0, x: 0, y: 0, linkedFrame: 5 })] },
      ],
    })),
  );
  // INVALID: frame header magic.
  expectCode('ASEPRITE_INVALID', () =>
    parseAseprite(buildAseprite({ frameOptions: [{ magic: 0x0000 }] })),
  );
  // UNSUPPORTED: depth other than 32.
  expectCode('ASEPRITE_UNSUPPORTED', () => parseAseprite(buildAseprite({ depth: 16 })));
  // UNSUPPORTED: group layer.
  expectCode('ASEPRITE_UNSUPPORTED', () => parseAseprite(buildAseprite({ layers: [{ name: 'group', type: 1 }] })));
  // UNSUPPORTED: tilemap layer.
  expectCode('ASEPRITE_UNSUPPORTED', () => parseAseprite(buildAseprite({ layers: [{ name: 'tiles', type: 2 }] })));
  // UNSUPPORTED: tilemap cel type 3.
  expectCode('ASEPRITE_UNSUPPORTED', () =>
    parseAseprite(buildAseprite({ frames: [{ cels: [tilemapCelChunk({ layerIndex: 0, x: 0, y: 0 })] }] })),
  );
  // UNSUPPORTED: non-zero unsupported header flags.
  expectCode('ASEPRITE_UNSUPPORTED', () => parseAseprite(buildAseprite({ flags: 1 })));
  // MAPPING: exporting an unknown action.
  expectCode('ASEPRITE_MAPPING', () => exportBundleAseprite(sampleBundle(), { actionId: 'missing' }));
  // MAPPING: malformed pxs.anchor metadata.
  const badMetadata = parseAseprite(buildAseprite({
    layers: [{ name: 'torso', userData: { 'pxs.anchor': 'nope' } }],
  }));
  expectCode('ASEPRITE_MAPPING', () => importAsepriteParts(badMetadata, { base: sampleBundle(), mode: 'replace' }));
});
