import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test, { type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';
import { crc32 } from 'node:zlib';

import { compileV2Character, type V2Frame } from '@pxs-gen/pixel';
import { canonicalStringify, type V2Bundle } from '@pxs-gen/protocol';

import {
  CharacterWorkspace,
  WorkspaceError,
  decodePng,
  exportCharacter,
  type ExportOptions,
} from '../src/index.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const STARTER_BUNDLE = join(REPO_ROOT, 'fixtures/starter-humanoid/character.json');
const KNIGHT_BUNDLE = join(REPO_ROOT, 'examples/characters/knight/character.json');
const WAVE_EXTENSION = join(REPO_ROOT, 'packages/workspace/test/fixtures/export-wave.json');

function compareStrings(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function options(out: string, overrides: Partial<ExportOptions> = {}): ExportOptions {
  return {
    out,
    formats: ['png'],
    actions: ['idle'],
    scale: 1,
    padding: 0,
    facing: 'e',
    hideEquipment: false,
    background: 'transparent',
    extensions: [],
    ...overrides,
  };
}

async function tempRoot(t: TestContext): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'pxs-gen-export-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

async function readBundle(path: string): Promise<V2Bundle> {
  return JSON.parse(await readFile(path, 'utf8')) as V2Bundle;
}

async function listFiles(root: string, prefix = ''): Promise<string[]> {
  const entries = await readdir(root, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) files.push(...await listFiles(join(root, entry.name), relative));
    else files.push(relative);
  }
  return files.sort(compareStrings);
}

function backgroundBytes(background: ExportOptions['background']): [number, number, number, number] {
  if (background === 'transparent') return [0, 0, 0, 0];
  return [
    Number.parseInt(background.slice(1, 3), 16),
    Number.parseInt(background.slice(3, 5), 16),
    Number.parseInt(background.slice(5, 7), 16),
    255,
  ];
}

function expectedTile(frame: V2Frame, scale: number, background: ExportOptions['background']): Uint8Array {
  const cell = 64 * scale;
  const bg = backgroundBytes(background);
  const out = new Uint8Array(cell * cell * 4);
  if (bg[3] !== 0) {
    for (let offset = 0; offset < out.length; offset += 4) out.set(bg, offset);
  }
  for (let y = 0; y < 64; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      const source = (y * 64 + x) * 4;
      if (frame.rgba[source + 3] === 0) continue;
      const pixel = frame.rgba.subarray(source, source + 4);
      for (let dy = 0; dy < scale; dy += 1) {
        for (let dx = 0; dx < scale; dx += 1) {
          const target = ((y * scale + dy) * cell + x * scale + dx) * 4;
          out.set(pixel, target);
        }
      }
    }
  }
  return out;
}

function assertCell(
  sheet: { width: number; height: number; rgba: Uint8Array },
  originX: number,
  originY: number,
  expected: Uint8Array,
  cell: number,
  label: string,
): void {
  const sheetBytes = Buffer.from(sheet.rgba.buffer, sheet.rgba.byteOffset, sheet.rgba.byteLength);
  const expectedBytes = Buffer.from(expected.buffer, expected.byteOffset, expected.byteLength);
  for (let row = 0; row < cell; row += 1) {
    const start = ((originY + row) * sheet.width + originX) * 4;
    assert.equal(
      Buffer.compare(sheetBytes.subarray(start, start + cell * 4), expectedBytes.subarray(row * cell * 4, (row + 1) * cell * 4)),
      0,
      `${label} row ${row}`,
    );
  }
}

function assertUniformBackground(
  sheet: { width: number; height: number; rgba: Uint8Array },
  originX: number,
  originY: number,
  width: number,
  height: number,
  bg: readonly [number, number, number, number],
): void {
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const at = ((originY + y) * sheet.width + originX + x) * 4;
      assert.deepEqual(
        [sheet.rgba[at], sheet.rgba[at + 1], sheet.rgba[at + 2], sheet.rgba[at + 3]],
        [...bg],
        `background pixel ${originX + x},${originY + y}`,
      );
    }
  }
}

async function expectWorkspaceError(promise: Promise<unknown>, code: string): Promise<WorkspaceError> {
  try {
    await promise;
  } catch (error) {
    assert.ok(error instanceof WorkspaceError, `expected WorkspaceError, got ${String(error)}`);
    assert.equal(error.code, code);
    return error;
  }
  assert.fail(`expected WorkspaceError ${code}`);
}

function parseGif(bytes: Uint8Array): {
  signature: string;
  width: number;
  height: number;
  loopCount: number | null;
  delays: number[];
  packedList: number[];
} {
  const signature = Buffer.from(bytes.subarray(0, 6)).toString('ascii');
  const width = bytes[6]! | (bytes[7]! << 8);
  const height = bytes[8]! | (bytes[9]! << 8);
  const logicalPacked = bytes[10]!;
  let offset = 13 + ((logicalPacked & 0x80) !== 0 ? (1 << ((logicalPacked & 0x07) + 1)) * 3 : 0);
  let loopCount: number | null = null;
  const delays: number[] = [];
  const packedList: number[] = [];
  while (offset < bytes.length) {
    const block = bytes[offset]!;
    if (block === 0x3b) break;
    if (block === 0x21) {
      const label = bytes[offset + 1]!;
      offset += 2;
      if (label === 0xf9) {
        const size = bytes[offset]!;
        packedList.push(bytes[offset + 1]!);
        delays.push(bytes[offset + 2]! | (bytes[offset + 3]! << 8));
        offset += 1 + size;
        if (bytes[offset] === 0) offset += 1;
      } else if (label === 0xff) {
        const size = bytes[offset]!;
        const app = Buffer.from(bytes.subarray(offset + 1, offset + 1 + size)).toString('ascii');
        offset += 1 + size;
        if (app === 'NETSCAPE2.0') {
          const subLength = bytes[offset]!;
          if (subLength === 3 && bytes[offset + 1] === 1) {
            loopCount = bytes[offset + 2]! | (bytes[offset + 3]! << 8);
          }
          offset += 1 + subLength;
          if (bytes[offset] === 0) offset += 1;
        } else {
          while (bytes[offset] !== 0) offset += 1 + bytes[offset]!;
          offset += 1;
        }
      } else {
        while (bytes[offset] !== 0) offset += 1 + bytes[offset]!;
        offset += 1;
      }
    } else if (block === 0x2c) {
      const imagePacked = bytes[offset + 9]!;
      offset += 10;
      if ((imagePacked & 0x80) !== 0) offset += (1 << ((imagePacked & 0x07) + 1)) * 3;
      offset += 1;
      while (bytes[offset] !== 0) offset += 1 + bytes[offset]!;
      offset += 1;
    } else {
      throw new Error(`unexpected GIF block 0x${block.toString(16)} at ${offset}`);
    }
  }
  return { signature, width, height, loopCount, delays, packedList };
}

function parseStoredZip(bytes: Uint8Array): Array<{ name: string; data: Uint8Array }> {
  const buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocd = buffer.length - 22;
  assert.equal(buffer.readUInt32LE(eocd), 0x06054b50);
  const count = buffer.readUInt16LE(eocd + 10);
  const centralSize = buffer.readUInt32LE(eocd + 12);
  const centralOffset = buffer.readUInt32LE(eocd + 16);
  assert.equal(centralOffset + centralSize, eocd);
  let cursor = centralOffset;
  const entries: Array<{ name: string; data: Uint8Array }> = [];
  for (let index = 0; index < count; index += 1) {
    assert.equal(buffer.readUInt32LE(cursor), 0x02014b50);
    const method = buffer.readUInt16LE(cursor + 10);
    assert.equal(method, 0);
    const crc = buffer.readUInt32LE(cursor + 16);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const nameLength = buffer.readUInt16LE(cursor + 28);
    const extraLength = buffer.readUInt16LE(cursor + 30);
    const commentLength = buffer.readUInt16LE(cursor + 32);
    const localOffset = buffer.readUInt32LE(cursor + 42);
    const name = buffer.toString('utf8', cursor + 46, cursor + 46 + nameLength);
    assert.equal(compressedSize, uncompressedSize);
    assert.equal(buffer.readUInt32LE(localOffset), 0x04034b50);
    const localNameLength = buffer.readUInt16LE(localOffset + 26);
    const localExtraLength = buffer.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const data = Uint8Array.from(buffer.subarray(dataStart, dataStart + compressedSize));
    assert.equal(crc32(data), crc);
    entries.push({ name, data });
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

test('strip sheet geometry applies scale, padding and literal background', async (t) => {
  const root = await tempRoot(t);
  const out = join(root, 'out');
  const result = await exportCharacter(
    { kind: 'bundle', path: STARTER_BUNDLE },
    options(out, {
      formats: ['png', 'aseprite', 'manifest'],
      scale: 2,
      padding: 4,
      background: '#123456',
    }),
  );
  const compiled = compileV2Character(await readBundle(STARTER_BUNDLE), { facing: 'e', hideEquipment: false });
  const idle = compiled.frames.idle!;
  assert.equal(idle.frames.length, 4);
  assert.deepEqual(result.manifest.sheet, {
    file: 'starter-humanoid-idle.png',
    layout: 'strip',
    width: idle.frames.length * 128 + (idle.frames.length - 1) * 4,
    height: 128,
  });
  const sheet = decodePng(await readFile(join(out, 'starter-humanoid-idle.png')), { maxDimension: 4096 });
  assert.equal(sheet.width, 524);
  assert.equal(sheet.height, 128);
  const cell = 128;
  const padding = 4;
  for (let frameIndex = 0; frameIndex < idle.frames.length; frameIndex += 1) {
    const originX = frameIndex * (cell + padding);
    assertCell(
      sheet,
      originX,
      0,
      expectedTile(idle.frames[frameIndex]!, 2, '#123456'),
      cell,
      `idle frame ${frameIndex}`,
    );
    if (frameIndex < idle.frames.length - 1) {
      assertUniformBackground(sheet, originX + cell, 0, padding, cell, [0x12, 0x34, 0x56, 255]);
    }
  }

  const aseprite = JSON.parse(await readFile(join(out, 'starter-humanoid.aseprite.json'), 'utf8'));
  assert.deepEqual(
    Object.keys(aseprite.frames),
    idle.frames.map((_, index) => `idle/${String(index).padStart(3, '0')}.png`),
  );
  assert.deepEqual(aseprite.meta, {
    image: 'starter-humanoid-idle.png',
    format: 'RGBA8888',
    size: { w: 524, h: 128 },
    scale: '2',
    frameTags: [{ name: 'idle', from: 0, to: 3, direction: 'forward', repeat: 'infinite' }],
  });
  assert.deepEqual(aseprite.frames['idle/001.png'], {
    frame: { x: 132, y: 0, w: 128, h: 128 },
    rotated: false,
    trimmed: false,
    spriteSourceSize: { x: 0, y: 0, w: 128, h: 128 },
    sourceSize: { w: 128, h: 128 },
    duration: 180,
  });
});

test('Aseprite frameTags index actual written frames for unequal action lengths', async (t) => {
  const root = await tempRoot(t);
  const out = join(root, 'out');
  await exportCharacter(
    { kind: 'bundle', path: STARTER_BUNDLE },
    options(out, { formats: ['aseprite'], actions: ['fall', 'wave'], extensions: [WAVE_EXTENSION] }),
  );
  const aseprite = JSON.parse(await readFile(join(out, 'starter-humanoid.aseprite.json'), 'utf8'));
  const frameKeys = Object.keys(aseprite.frames);
  const tags = aseprite.meta.frameTags as Array<{ name: string; from: number; to: number }>;
  assert.deepEqual(tags.map(({ name, from, to }) => [name, from, to]), [
    ['fall', 0, 1],
    ['wave', 2, 5],
  ]);
  assert.equal(tags.at(-1)!.to, frameKeys.length - 1);
  for (const tag of tags) {
    assert.deepEqual(
      frameKeys.slice(tag.from, tag.to + 1),
      Array.from({ length: tag.to - tag.from + 1 }, (_, index) => `${tag.name}/${String(index).padStart(3, '0')}.png`),
    );
  }
});

test('malformed inline actionExtensions fail validation before extension extraction and write no files', async (t) => {
  const root = await tempRoot(t);
  const bundlePath = join(root, 'malformed-inline.json');
  await writeFile(
    bundlePath,
    canonicalStringify({ ...(await readBundle(STARTER_BUNDLE)), actionExtensions: [null] }),
    'utf8',
  );
  const out = join(root, 'out');
  const error = await expectWorkspaceError(
    exportCharacter({ kind: 'bundle', path: bundlePath }, options(out, { formats: ['manifest'] })),
    'VALIDATION_FAILED',
  );
  const details = error.details;
  assert.ok(typeof details === 'object' && details !== null && 'issues' in details);
  assert.ok(Array.isArray(details.issues) && details.issues.length > 0);
  assert.equal(existsSync(out), false);
});

test('multiple actions produce a grid in preset order with atlas, TexturePacker and Godot outputs', async (t) => {
  const root = await tempRoot(t);
  const out = join(root, 'out');
  const result = await exportCharacter(
    { kind: 'bundle', path: STARTER_BUNDLE },
    options(out, {
      formats: ['png', 'aseprite', 'texturepacker', 'godot', 'manifest'],
      actions: ['walk', 'idle'],
    }),
  );
  assert.deepEqual(result.manifest.options.actions, ['idle', 'walk']);
  assert.deepEqual(result.manifest.sheet, {
    file: 'starter-humanoid.png',
    layout: 'grid',
    width: 256,
    height: 128,
  });
  const compiled = compileV2Character(await readBundle(STARTER_BUNDLE), { facing: 'e', hideEquipment: false });
  const sheet = decodePng(await readFile(join(out, 'starter-humanoid.png')), { maxDimension: 4096 });
  assert.equal(sheet.width, 256);
  assert.equal(sheet.height, 128);
  const ordered = ['idle', 'walk'] as const;
  ordered.forEach((actionId, row) => {
    const action = compiled.frames[actionId]!;
    action.frames.forEach((frame, frameIndex) => {
      assertCell(
        sheet,
        frameIndex * 64,
        row * 64,
        expectedTile(frame, 1, 'transparent'),
        64,
        `${actionId} frame ${frameIndex}`,
      );
    });
  });

  const aseprite = JSON.parse(await readFile(join(out, 'starter-humanoid.aseprite.json'), 'utf8'));
  assert.deepEqual(aseprite.meta.frameTags, [
    { name: 'idle', from: 0, to: 3, direction: 'forward', repeat: 'infinite' },
    { name: 'walk', from: 4, to: 7, direction: 'forward', repeat: 'infinite' },
  ]);
  assert.deepEqual(aseprite.frames['walk/000.png'].frame, { x: 0, y: 64, w: 64, h: 64 });
  assert.equal(aseprite.meta.image, 'starter-humanoid.png');

  const texturepacker = JSON.parse(await readFile(join(out, 'starter-humanoid.texturepacker.json'), 'utf8'));
  assert.equal('frameTags' in texturepacker.meta, false);
  assert.deepEqual(texturepacker.meta, {
    image: aseprite.meta.image,
    format: aseprite.meta.format,
    size: aseprite.meta.size,
    scale: aseprite.meta.scale,
  });
  assert.deepEqual(texturepacker.frames, aseprite.frames);
  assert.deepEqual(texturepacker.animations, {
    idle: ['idle/000.png', 'idle/001.png', 'idle/002.png', 'idle/003.png'],
    walk: ['walk/000.png', 'walk/001.png', 'walk/002.png', 'walk/003.png'],
  });

  const godot = await readFile(join(out, 'starter-humanoid.godot.tres'), 'utf8');
  assert.ok(godot.includes('[gd_resource type="SpriteFrames" load_steps=10 format=3]'));
  assert.ok(godot.includes('[ext_resource type="Texture2D" path="res://starter-humanoid.png" id="1_sheet"]'));
  assert.ok(godot.includes(
    '[sub_resource type="AtlasTexture" id="AtlasTexture_idle_0"]\n'
    + 'atlas = ExtResource("1_sheet")\n'
    + 'region = Rect2(0, 0, 64, 64)\n',
  ));
  assert.ok(godot.includes(
    '[sub_resource type="AtlasTexture" id="AtlasTexture_walk_0"]\n'
    + 'atlas = ExtResource("1_sheet")\n'
    + 'region = Rect2(0, 64, 64, 64)\n',
  ));
  assert.ok(godot.includes('"duration": 300.0,'));
  assert.ok(godot.includes('"duration": 180.0,'));
  assert.ok(godot.includes('"speed": 1000.0'));
  assert.ok(godot.includes('"loop": true'));
  assert.ok(godot.includes('"name": &"idle"'));
  assert.ok(godot.includes('"name": &"walk"'));
  assert.equal(godot.includes('\r'), false);
});

test('facing west mirrors pixels and hideEquipment changes compiled output', async (t) => {
  const root = await tempRoot(t);
  const outEast = join(root, 'east');
  const outWest = join(root, 'west');
  const outHidden = join(root, 'hidden');
  const [east, west, hidden] = await Promise.all([
    exportCharacter(
      { kind: 'bundle', path: KNIGHT_BUNDLE },
      options(outEast, { formats: ['png', 'manifest'] }),
    ),
    exportCharacter(
      { kind: 'bundle', path: KNIGHT_BUNDLE },
      options(outWest, { formats: ['png', 'manifest'], facing: 'w' }),
    ),
    exportCharacter(
      { kind: 'bundle', path: KNIGHT_BUNDLE },
      options(outHidden, { formats: ['png', 'manifest'], hideEquipment: true }),
    ),
  ]);
  const eastSheet = decodePng(await readFile(join(outEast, east.manifest.sheet!.file)), { maxDimension: 1024 });
  const westSheet = decodePng(await readFile(join(outWest, west.manifest.sheet!.file)), { maxDimension: 1024 });
  const hiddenSheet = decodePng(await readFile(join(outHidden, hidden.manifest.sheet!.file)), { maxDimension: 1024 });
  const frameCount = eastSheet.width / 64;
  for (let frameIndex = 0; frameIndex < frameCount; frameIndex += 1) {
    for (let y = 0; y < 64; y += 1) {
      for (let x = 0; x < 64; x += 1) {
        const eastAt = (y * eastSheet.width + frameIndex * 64 + x) * 4;
        const westAt = (y * westSheet.width + frameIndex * 64 + (63 - x)) * 4;
        assert.deepEqual(
          [...westSheet.rgba.subarray(westAt, westAt + 4)],
          [...eastSheet.rgba.subarray(eastAt, eastAt + 4)],
          `frame ${frameIndex} pixel ${x},${y}`,
        );
      }
    }
  }
  assert.notEqual(Buffer.compare(Buffer.from(eastSheet.rgba), Buffer.from(westSheet.rgba)), 0);
  assert.notEqual(east.manifest.contentHash, hidden.manifest.contentHash);
  assert.notEqual(Buffer.compare(Buffer.from(eastSheet.rgba), Buffer.from(hiddenSheet.rgba)), 0);
  const hiddenCompiled = compileV2Character(await readBundle(KNIGHT_BUNDLE), {
    facing: 'e',
    hideEquipment: true,
  });
  assert.equal(hidden.manifest.contentHash, hiddenCompiled.contentHash);
});

test('GIF delays follow durationMs and non-looping extensions write loop count 1', async (t) => {
  const root = await tempRoot(t);
  const outIdle = join(root, 'idle');
  const idleResult = await exportCharacter(
    { kind: 'bundle', path: STARTER_BUNDLE },
    options(outIdle, { formats: ['gif'] }),
  );
  assert.equal(idleResult.manifest.sheet, null);
  const idleGif = parseGif(new Uint8Array(await readFile(join(outIdle, 'starter-humanoid-idle.gif'))));
  assert.equal(idleGif.signature, 'GIF89a');
  assert.equal(idleGif.width, 64);
  assert.equal(idleGif.height, 64);
  assert.equal(idleGif.loopCount, 0);
  assert.deepEqual(idleGif.delays, [30, 18, 30, 18]);
  assert.ok(idleGif.packedList.every((packed) => packed === 0x09));

  const outWave = join(root, 'wave');
  const waveResult = await exportCharacter(
    { kind: 'bundle', path: STARTER_BUNDLE },
    options(outWave, {
      formats: ['gif', 'godot', 'manifest'],
      actions: ['wave', 'idle'],
      extensions: [WAVE_EXTENSION],
    }),
  );
  assert.deepEqual(waveResult.manifest.options.actions, ['idle', 'wave']);
  assert.deepEqual(waveResult.manifest.options.extensions, ['wave']);
  assert.deepEqual(waveResult.manifest.sheet, {
    file: 'starter-humanoid.png',
    layout: 'grid',
    width: 4 * 64,
    height: 2 * 64,
  });
  assert.equal(waveResult.files.some((file) => file.path === 'starter-humanoid.png'), true);
  assert.deepEqual(
    waveResult.manifest.actions.map((action) => [action.id, action.source, action.loop]),
    [['idle', 'preset', true], ['wave', 'extension', false]],
  );
  assert.equal(waveResult.manifest.actions[1]!.frames[0]!.file, 'wave/000.png');
  assert.deepEqual(waveResult.manifest.actions[1]!.frames.map((frame) => frame.durationMs), [120, 180, 125, 300]);
  const waveGif = parseGif(new Uint8Array(await readFile(join(outWave, 'starter-humanoid-wave.gif'))));
  assert.equal(waveGif.width, 64);
  assert.equal(waveGif.height, 64);
  assert.equal(waveGif.loopCount, 1);
  assert.deepEqual(waveGif.delays, [12, 18, 13, 30]);
  const godot = await readFile(join(outWave, 'starter-humanoid.godot.tres'), 'utf8');
  assert.ok(godot.includes('"loop": false'));
  assert.ok(godot.includes('"name": &"wave"'));
  assert.ok(godot.includes('"duration": 120.0'));
  assert.ok(godot.includes('[gd_resource type="SpriteFrames" load_steps=10 format=3]'));
});

test('metadata-only formats include the PNG sheet automatically while manifest-only stays sheetless', async (t) => {
  const root = await tempRoot(t);
  const sheetFile = 'starter-humanoid-idle.png';
  for (const format of ['aseprite', 'texturepacker', 'godot'] as const) {
    const out = join(root, format);
    const result = await exportCharacter(
      { kind: 'bundle', path: STARTER_BUNDLE },
      options(out, { formats: [format] }),
    );
    const metaFile = format === 'aseprite'
      ? 'starter-humanoid.aseprite.json'
      : format === 'texturepacker'
        ? 'starter-humanoid.texturepacker.json'
        : 'starter-humanoid.godot.tres';
    const expectedFiles = [metaFile, sheetFile].sort(compareStrings);
    assert.deepEqual(result.files.map((file) => file.path), expectedFiles, format);
    assert.deepEqual(await listFiles(out), expectedFiles, format);
    assert.deepEqual(result.manifest.sheet, { file: sheetFile, layout: 'strip', width: 4 * 64, height: 64 }, format);
    if (format === 'godot') {
      const godot = await readFile(join(out, metaFile), 'utf8');
      assert.ok(godot.includes(`path="res://${sheetFile}"`), format);
    } else {
      const document = JSON.parse(await readFile(join(out, metaFile), 'utf8')) as { meta: { image: string } };
      assert.equal(document.meta.image, sheetFile, format);
    }
  }

  const manifestOut = join(root, 'manifest');
  const manifestOnly = await exportCharacter(
    { kind: 'bundle', path: STARTER_BUNDLE },
    options(manifestOut, { formats: ['manifest'] }),
  );
  assert.equal(manifestOnly.manifest.sheet, null);
  assert.deepEqual(manifestOnly.files, []);
  assert.deepEqual(await listFiles(manifestOut), ['starter-humanoid.export.json']);
});

test('per-frame PNG sequence writes zero-padded action directories and rejects unknown actions', async (t) => {
  const root = await tempRoot(t);
  const out = join(root, 'out');
  const result = await exportCharacter(
    { kind: 'bundle', path: STARTER_BUNDLE },
    options(out, { formats: ['frames'], actions: ['walk'], scale: 2, padding: 4, background: '#123456' }),
  );
  assert.deepEqual(result.files.map((file) => file.path), [
    'walk/000.png',
    'walk/001.png',
    'walk/002.png',
    'walk/003.png',
  ]);
  assert.deepEqual(await listFiles(out), result.files.map((file) => file.path));
  const compiled = compileV2Character(await readBundle(STARTER_BUNDLE), { facing: 'e', hideEquipment: false });
  const walk = compiled.frames.walk!;
  assert.equal(walk.frames.length, 4);
  const first = decodePng(await readFile(join(out, 'walk', '000.png')), { maxDimension: 4096 });
  assert.equal(first.width, 128);
  assert.equal(first.height, 128);
  assert.deepEqual(
    Uint8Array.from(first.rgba),
    expectedTile(walk.frames[0]!, 2, '#123456'),
  );

  const unknownError = await expectWorkspaceError(
    exportCharacter(
      { kind: 'bundle', path: STARTER_BUNDLE },
      options(join(root, 'unknown'), { formats: ['manifest'], actions: ['idle', 'dance'] }),
    ),
    'ACTION_UNKNOWN',
  );
  assert.equal(unknownError.code, 'ACTION_UNKNOWN');
});

test('all formats write deterministic files, manifest hashes and Viewer-ready ZIP entries', async (t) => {
  const root = await tempRoot(t);
  const outA = join(root, 'a');
  const outB = join(root, 'b');
  const exportOptions = options(outA, {
    formats: ['png', 'gif', 'frames', 'aseprite', 'texturepacker', 'godot', 'manifest', 'zip'],
    actions: ['idle'],
    scale: 2,
    padding: 4,
    background: '#123456',
    extensions: [WAVE_EXTENSION],
  });
  const [first, second] = await Promise.all([
    exportCharacter({ kind: 'bundle', path: STARTER_BUNDLE }, exportOptions),
    exportCharacter({ kind: 'bundle', path: STARTER_BUNDLE }, { ...exportOptions, out: outB }),
  ]);
  const sourceBundle = await readBundle(STARTER_BUNDLE);
  const waveExtension = JSON.parse(await readFile(WAVE_EXTENSION, 'utf8'));
  const manifest = first.manifest;
  assert.equal(manifest.schema, 'pxs-gen/export-manifest/1');
  assert.equal(manifest.bundleId, 'starter-humanoid');
  assert.equal(
    manifest.contentHash,
    compileV2Character({ ...sourceBundle, actionExtensions: [waveExtension] }, { facing: 'e', hideEquipment: false }).contentHash,
  );
  assert.equal(manifest.base, 'humanoid-64');
  assert.equal(manifest.actionLib, '2.0.0');
  assert.equal(manifest.canvas, 64);
  assert.equal(manifest.groundY, 50);
  assert.deepEqual(manifest.options, {
    facing: 'e',
    hideEquipment: false,
    scale: 2,
    padding: 4,
    background: '#123456',
    actions: ['idle'],
    extensions: ['wave'],
  });
  assert.deepEqual(manifest.sheet, {
    file: 'starter-humanoid-idle.png',
    layout: 'strip',
    width: 524,
    height: 128,
  });
  assert.equal(manifest.actions.length, 1);
  assert.deepEqual(
    { id: manifest.actions[0]!.id, source: manifest.actions[0]!.source, loop: manifest.actions[0]!.loop },
    { id: 'idle', source: 'preset', loop: true },
  );
  assert.deepEqual(
    manifest.actions[0]!.frames.map((frame) => ({ index: frame.index, file: frame.file, durationMs: frame.durationMs, rect: frame.rect })),
    [
      { index: 0, file: 'idle/000.png', durationMs: 300, rect: { x: 0, y: 0, w: 128, h: 128 } },
      { index: 1, file: 'idle/001.png', durationMs: 180, rect: { x: 132, y: 0, w: 128, h: 128 } },
      { index: 2, file: 'idle/002.png', durationMs: 300, rect: { x: 264, y: 0, w: 128, h: 128 } },
      { index: 3, file: 'idle/003.png', durationMs: 180, rect: { x: 396, y: 0, w: 128, h: 128 } },
    ],
  );
  const sortedPaths = manifest.files.map((file) => file.path).sort(compareStrings);
  assert.deepEqual(manifest.files.map((file) => file.path), sortedPaths);
  for (const file of manifest.files) {
    const bytes = await readFile(join(outA, file.path));
    assert.equal(file.bytes, bytes.length, `${file.path} bytes`);
    assert.equal(file.sha256, createHash('sha256').update(bytes).digest('hex'), `${file.path} sha256`);
  }
  assert.equal(manifest.files.some((file) => file.path === 'starter-humanoid.export.json'), false);
  assert.equal(manifest.files.some((file) => file.path === 'starter-humanoid.zip'), false);
  assert.deepEqual(
    (await listFiles(outA)).sort(compareStrings),
    [...manifest.files.map((file) => file.path), 'starter-humanoid.export.json', 'starter-humanoid.zip'].sort(compareStrings),
  );
  const writtenManifest = await readFile(join(outA, 'starter-humanoid.export.json'), 'utf8');
  assert.equal(writtenManifest, canonicalStringify(manifest));

  const zipEntries = parseStoredZip(new Uint8Array(await readFile(join(outA, 'starter-humanoid.zip'))));
  assert.deepEqual(
    zipEntries.map((entry) => entry.name),
    ['character.json', 'extensions/wave.json', 'export/manifest.json'],
  );
  assert.equal(
    Buffer.from(zipEntries[0]!.data).toString('utf8'),
    canonicalStringify(sourceBundle),
  );
  assert.equal(
    Buffer.from(zipEntries[1]!.data).toString('utf8'),
    canonicalStringify(waveExtension),
  );
  assert.deepEqual(zipEntries[2]!.data, new Uint8Array(await readFile(join(outA, 'starter-humanoid.export.json'))));
  assert.deepEqual(first.files, second.files);

  const filesA = await listFiles(outA);
  const filesB = await listFiles(outB);
  assert.deepEqual(filesB, filesA);
  for (const relative of filesA) {
    assert.deepEqual(
      await readFile(join(outB, relative)),
      await readFile(join(outA, relative)),
      `deterministic bytes for ${relative}`,
    );
  }
});

test('extension files are validated for duplicate ids, preset clashes, limits and malformed JSON', async (t) => {
  const root = await tempRoot(t);
  const wave = JSON.parse(await readFile(WAVE_EXTENSION, 'utf8'));
  const writeJson = async (name: string, value: unknown): Promise<string> => {
    const path = join(root, name);
    await writeFile(path, typeof value === 'string' ? value : canonicalStringify(value), 'utf8');
    return path;
  };
  const duplicateFile = await writeJson('duplicate-wave.json', wave);
  const presetClash = await writeJson('preset-clash.json', { ...wave, id: 'idle' });
  const badJson = await writeJson('broken.json', '{"schemaVersion":');
  const inlineCollision = await writeJson(
    'inline-collision-bundle.json',
    { ...(await readBundle(STARTER_BUNDLE)), actionExtensions: [wave] },
  );
  const eightInline = Array.from({ length: 8 }, (_, index) => ({
    ...wave,
    id: `extra_${String(index + 1)}`,
  }));
  const nineTotal = await writeJson(
    'nine-total-bundle.json',
    { ...(await readBundle(STARTER_BUNDLE)), actionExtensions: eightInline },
  );

  await expectWorkspaceError(
    exportCharacter(
      { kind: 'bundle', path: STARTER_BUNDLE },
      options(join(root, 'dup'), { formats: ['manifest'], extensions: [WAVE_EXTENSION, duplicateFile] }),
    ),
    'EXTENSION_INVALID',
  );
  await expectWorkspaceError(
    exportCharacter(
      { kind: 'bundle', path: STARTER_BUNDLE },
      options(join(root, 'preset'), { formats: ['manifest'], extensions: [presetClash] }),
    ),
    'EXTENSION_INVALID',
  );
  await expectWorkspaceError(
    exportCharacter(
      { kind: 'bundle', path: inlineCollision },
      options(join(root, 'inline-collision'), { formats: ['manifest'], extensions: [WAVE_EXTENSION] }),
    ),
    'EXTENSION_INVALID',
  );
  await expectWorkspaceError(
    exportCharacter(
      { kind: 'bundle', path: nineTotal },
      options(join(root, 'nine'), { formats: ['manifest'], extensions: [WAVE_EXTENSION] }),
    ),
    'EXTENSION_INVALID',
  );
  await expectWorkspaceError(
    exportCharacter(
      { kind: 'bundle', path: STARTER_BUNDLE },
      options(join(root, 'broken'), { formats: ['manifest'], extensions: [badJson] }),
    ),
    'EXTENSION_INVALID',
  );
});

test('non-empty output directories and invalid bundles fail with their error codes', async (t) => {
  const root = await tempRoot(t);
  const out = join(root, 'out');
  await mkdir(out, { recursive: true });
  await writeFile(join(out, 'existing.txt'), 'keep', 'utf8');
  const outputError = await expectWorkspaceError(
    exportCharacter(
      { kind: 'bundle', path: STARTER_BUNDLE },
      options(out, { formats: ['manifest'] }),
    ),
    'EXPORT_OUT_NOT_EMPTY',
  );
  assert.equal(outputError.code, 'EXPORT_OUT_NOT_EMPTY');
  assert.deepEqual(await readdir(out), ['existing.txt']);

  const brokenBundle = join(root, 'broken-bundle.json');
  await writeFile(brokenBundle, canonicalStringify({ schemaVersion: 'pxs-gen/2.0', id: 'broken' }), 'utf8');
  const validationError = await expectWorkspaceError(
    exportCharacter(
      { kind: 'bundle', path: brokenBundle },
      options(join(root, 'invalid'), { formats: ['manifest'] }),
    ),
    'VALIDATION_FAILED',
  );
  const details = validationError.details;
  assert.ok(typeof details === 'object' && details !== null && 'issues' in details);
  const issues = details.issues;
  assert.ok(Array.isArray(issues));
  assert.ok(issues.length > 0);

  await expectWorkspaceError(
    exportCharacter(
      { kind: 'bundle', path: brokenBundle.replace('broken-bundle.json', 'missing.json') },
      options(join(root, 'missing'), { formats: ['manifest'] }),
    ),
    'WORKSPACE_INVALID',
  );
});

test('bundle source stays read-only and workspace source reads through CharacterWorkspace', async (t) => {
  const root = await tempRoot(t);
  const bundleDir = join(root, 'bundle');
  await mkdir(bundleDir, { recursive: true });
  await copyFile(STARTER_BUNDLE, join(bundleDir, 'character.json'));
  const bundled = await exportCharacter(
    { kind: 'bundle', path: join(bundleDir, 'character.json') },
    options(join(root, 'bundle-out'), { formats: ['png', 'manifest'] }),
  );
  assert.deepEqual(await readdir(bundleDir), ['character.json']);

  const workspaceDir = join(root, 'workspace');
  await CharacterWorkspace.create(workspaceDir, {
    'character.json': await readFile(join(bundleDir, 'character.json'), 'utf8'),
  });
  const fromWorkspace = await exportCharacter(
    { kind: 'workspace', path: workspaceDir },
    options(join(root, 'workspace-out'), { formats: ['png', 'manifest'] }),
  );
  assert.equal(fromWorkspace.manifest.schema, 'pxs-gen/export-manifest/1');
  assert.equal(fromWorkspace.manifest.bundleId, 'starter-humanoid');
  assert.deepEqual(fromWorkspace.manifest, bundled.manifest);
});
