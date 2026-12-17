import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TestContext } from 'node:test';

import { compileV2Character } from '../packages/pixel/src/index.ts';
import type { V2Bundle } from '../packages/protocol/src/index.ts';
import { decodePng } from '../packages/workspace/src/png.ts';
import { parseLfsPointer } from './verify-v2-docs.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = join(REPO_ROOT, 'scripts', 'render-v2-showcase.ts');
const ASSETS = join(REPO_ROOT, 'docs', 'assets');
const CHARACTERS = ['starter-humanoid', 'knight', 'mage', 'rogue', 'engineer', 'archer'] as const;
const SHOWCASE_SIZE = 256;
const HERO_WIDTH = SHOWCASE_SIZE * CHARACTERS.length;
const HERO_HEIGHT = 320;

interface DecodedGif {
  width: number;
  height: number;
  frames: Uint8Array[];
}

function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function runRender(args: string[]): string {
  const result = spawnSync(process.execPath, [SCRIPT, ...args], { cwd: REPO_ROOT, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return result.stdout;
}

function committedDigest(path: string, freshBytes: Uint8Array, label: string): string {
  const bytes = readFileSync(path);
  const pointer = parseLfsPointer(bytes.toString('utf8'));
  if (pointer) {
    assert.equal(pointer.size, freshBytes.length, `${label} LFS pointer size matches fresh render`);
    return pointer.oid;
  }
  return sha256(bytes);
}

function decodeGif(bytes: Uint8Array): DecodedGif {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  assert.equal(String.fromCharCode(...bytes.subarray(0, 6)), 'GIF89a');
  const width = view.getUint16(6, true);
  const height = view.getUint16(8, true);
  const packed = bytes[10]!;
  let offset = 13;
  let globalTable: number[] | null = null;
  if ((packed & 0x80) !== 0) {
    const count = 1 << ((packed & 0x07) + 1);
    globalTable = [];
    for (let index = 0; index < count; index += 1) {
      const at = offset + index * 3;
      globalTable.push((bytes[at]! << 16) | (bytes[at + 1]! << 8) | bytes[at + 2]!);
    }
    offset += count * 3;
  }
  const skipSubBlocks = (): void => {
    while (bytes[offset] !== 0) offset += bytes[offset]! + 1;
    offset += 1;
  };
  const frames: Uint8Array[] = [];
  while (offset < bytes.length) {
    const marker = bytes[offset++]!;
    if (marker === 0x3b) break;
    if (marker === 0x21) {
      offset += 1;
      skipSubBlocks();
      continue;
    }
    assert.equal(marker, 0x2c, `unexpected GIF block 0x${marker.toString(16)}`);
    offset += 4;
    const frameWidth = view.getUint16(offset, true);
    const frameHeight = view.getUint16(offset + 2, true);
    offset += 4;
    const imagePacked = bytes[offset++]!;
    assert.equal(frameWidth, width);
    assert.equal(frameHeight, height);
    let palette = globalTable;
    if ((imagePacked & 0x80) !== 0) {
      const count = 1 << ((imagePacked & 0x07) + 1);
      palette = [];
      for (let index = 0; index < count; index += 1) {
        const at = offset + index * 3;
        palette.push((bytes[at]! << 16) | (bytes[at + 1]! << 8) | bytes[at + 2]!);
      }
      offset += count * 3;
    }
    assert.ok(palette, 'GIF frame has a color table');
    const minCodeSize = bytes[offset++]!;
    const data: number[] = [];
    while (bytes[offset] !== 0) {
      const length = bytes[offset++]!;
      for (let index = 0; index < length; index += 1) data.push(bytes[offset + index]!);
      offset += length;
    }
    offset += 1;
    const clearCode = 1 << minCodeSize;
    const eoiCode = clearCode + 1;
    let codeSize = minCodeSize + 1;
    let bitPos = 0;
    const readCode = (): number => {
      let value = 0;
      for (let bit = 0; bit < codeSize; bit += 1) {
        const byte = data[bitPos >> 3] ?? 0;
        value |= ((byte >> (bitPos & 7)) & 1) << bit;
        bitPos += 1;
      }
      return value;
    };
    const resetDict = (): Array<Uint8Array | undefined> => {
      const dict: Array<Uint8Array | undefined> = [];
      for (let index = 0; index < clearCode; index += 1) dict[index] = Uint8Array.of(index);
      dict.length = clearCode + 2;
      return dict;
    };
    let dict = resetDict();
    let nextCode = clearCode + 2;
    let previous: Uint8Array | null = null;
    const pixels: number[] = [];
    const concat = (left: Uint8Array, right: number): Uint8Array => {
      const merged = new Uint8Array(left.length + 1);
      merged.set(left);
      merged[left.length] = right;
      return merged;
    };
    while (true) {
      const code = readCode();
      if (code === clearCode) {
        dict = resetDict();
        nextCode = clearCode + 2;
        codeSize = minCodeSize + 1;
        previous = null;
        continue;
      }
      if (code === eoiCode) break;
      let entry: Uint8Array;
      if (code < nextCode) {
        const stored = dict[code];
        if (!stored) throw new Error(`missing LZW entry ${code}`);
        entry = stored;
      } else if (code === nextCode && previous) {
        entry = concat(previous, previous[0]!);
      } else {
        throw new Error(`invalid LZW code ${code}`);
      }
      for (const value of entry) pixels.push(value);
      if (previous && nextCode < 4096) {
        dict[nextCode] = concat(previous, entry[0]!);
        nextCode += 1;
        if (nextCode === (1 << codeSize) && codeSize < 12) codeSize += 1;
      }
      previous = entry;
    }
    assert.equal(pixels.length, width * height, 'decoded GIF frame covers the canvas');
    const rgbaFrame = new Uint8Array(width * height * 4);
    for (let index = 0; index < pixels.length; index += 1) {
      const rgb = palette[pixels[index]!];
      assert.ok(rgb !== undefined, `palette index ${pixels[index]} in range`);
      rgbaFrame[index * 4] = (rgb >> 16) & 0xff;
      rgbaFrame[index * 4 + 1] = (rgb >> 8) & 0xff;
      rgbaFrame[index * 4 + 2] = rgb & 0xff;
      rgbaFrame[index * 4 + 3] = 255;
    }
    frames.push(rgbaFrame);
  }
  return { width, height, frames };
}

test('renders hero and six showcase PNG/GIF sets deterministically from verified bundles', (t: TestContext) => {
  const first = mkdtempSync(join(tmpdir(), 'pxs-gen-showcase-a-'));
  const second = mkdtempSync(join(tmpdir(), 'pxs-gen-showcase-b-'));
  t.after(() => {
    rmSync(first, { recursive: true, force: true });
    rmSync(second, { recursive: true, force: true });
  });
  runRender(['--all', '--out', first]);
  runRender(['--all', '--out', second]);

  const expectedFiles = [
    'pxs-gen-hero.png',
    'showcase-provenance.json',
    ...CHARACTERS.flatMap((id) => [`showcase-${id}.png`, `showcase-${id}-idle.gif`]),
  ].sort();

  for (const file of expectedFiles) {
    const a = readFileSync(join(first, file));
    const b = readFileSync(join(second, file));
    const freshHash = sha256(a);
    assert.equal(sha256(b), freshHash, `${file} renders deterministically`);
    assert.equal(existsSync(join(ASSETS, file)), true, `committed docs/assets/${file} exists`);
    assert.equal(committedDigest(join(ASSETS, file), a, file), freshHash, `${file} matches committed asset`);
  }

  const manifest = JSON.parse(readFileSync(join(ASSETS, 'showcase-provenance.json'), 'utf8')) as {
    schema: string;
    renderer: string;
    sourceKind: string;
    license: string;
    characters: Array<{
      id: string;
      bundle: string;
      bundleSha256: string;
      png: { path: string; sha256: string; width: number; height: number; action: string; frame: number; scale: number };
      gif: { path: string; sha256: string; width: number; height: number; action: string; frameCount: number; delayMs: number; scale: number };
    }>;
    hero: { path: string; sha256: string; width: number; height: number; scale: number };
  };
  assert.equal(manifest.schema, 'pxs-gen/showcase-provenance/1');
  assert.equal(manifest.renderer, 'scripts/render-v2-showcase.ts');
  assert.equal(manifest.sourceKind, 'original');
  assert.equal(manifest.license, 'MIT');
  assert.equal('archetypes' in manifest, false);
  assert.deepEqual(manifest.characters.map((entry) => entry.id), [...CHARACTERS]);
  assert.equal(manifest.hero.path, 'docs/assets/pxs-gen-hero.png');
  assert.equal(manifest.hero.width, HERO_WIDTH);
  assert.equal(manifest.hero.height, HERO_HEIGHT);
  assert.equal(manifest.hero.scale, 4);
  const freshHeroBytes = readFileSync(join(first, 'pxs-gen-hero.png'));
  assert.equal(manifest.hero.sha256, sha256(freshHeroBytes));
  assert.equal(
    committedDigest(join(ASSETS, 'pxs-gen-hero.png'), freshHeroBytes, 'pxs-gen-hero.png'),
    manifest.hero.sha256,
  );

  const hero = decodePng(freshHeroBytes, { maxDimension: HERO_WIDTH });
  assert.equal(hero.width, HERO_WIDTH);
  assert.equal(hero.height, HERO_HEIGHT);
  for (let index = 3; index < hero.rgba.length; index += 4) {
    assert.equal(hero.rgba[index], 255, 'hero pixels are opaque');
  }

  for (const entry of manifest.characters) {
    const relativeBundle = entry.id === 'starter-humanoid'
      ? 'fixtures/starter-humanoid/character.json'
      : `examples/characters/${entry.id}/character.json`;
    const bundlePath = join(REPO_ROOT, relativeBundle);
    const bundleBytes = readFileSync(bundlePath);
    assert.equal(entry.bundle, relativeBundle);
    assert.equal(entry.bundleSha256, sha256(bundleBytes));
    assert.equal(entry.bundleSha256, sha256(readFileSync(join(REPO_ROOT, entry.bundle))));
    const character = compileV2Character(JSON.parse(bundleBytes.toString('utf8')) as V2Bundle);
    const idleFrames = character.frames.idle!.frames;

    assert.equal(entry.png.path, `docs/assets/showcase-${entry.id}.png`);
    assert.equal(entry.png.action, 'idle');
    assert.equal(entry.png.frame, 0);
    assert.equal(entry.png.width, SHOWCASE_SIZE);
    assert.equal(entry.png.height, SHOWCASE_SIZE);
    assert.equal(entry.png.scale, 4);
    const pngBytes = readFileSync(join(first, `showcase-${entry.id}.png`));
    assert.equal(entry.png.sha256, sha256(pngBytes));
    assert.equal(
      committedDigest(join(ASSETS, `showcase-${entry.id}.png`), pngBytes, `showcase-${entry.id}.png`),
      entry.png.sha256,
    );
    const png = decodePng(pngBytes);
    assert.equal(png.width, SHOWCASE_SIZE);
    assert.equal(png.height, SHOWCASE_SIZE);
    for (let index = 3; index < png.rgba.length; index += 4) {
      assert.equal(png.rgba[index], 255, 'showcase pixels are opaque');
    }

    assert.equal(entry.gif.path, `docs/assets/showcase-${entry.id}-idle.gif`);
    assert.equal(entry.gif.action, 'idle');
    assert.equal(entry.gif.frameCount, idleFrames.length);
    assert.equal(entry.gif.delayMs, 200);
    assert.equal(entry.gif.width, SHOWCASE_SIZE);
    assert.equal(entry.gif.height, SHOWCASE_SIZE);
    assert.equal(entry.gif.scale, 4);
    const gifBytes = readFileSync(join(first, `showcase-${entry.id}-idle.gif`));
    assert.equal(entry.gif.sha256, sha256(gifBytes));
    assert.equal(
      committedDigest(join(ASSETS, `showcase-${entry.id}-idle.gif`), gifBytes, `showcase-${entry.id}-idle.gif`),
      entry.gif.sha256,
    );
    const gif = decodeGif(gifBytes);
    assert.equal(gif.width, SHOWCASE_SIZE);
    assert.equal(gif.height, SHOWCASE_SIZE);
    assert.equal(gif.frames.length, idleFrames.length);
    for (let index = 0; index < png.rgba.length; index += 1) {
      assert.equal(gif.frames[0]![index], png.rgba[index], 'GIF frame 0 matches the showcase PNG');
    }
    let nonBackground = 0;
    for (let index = 0; index < gif.frames[0]!.length; index += 4) {
      const rgb = (gif.frames[0]![index]! << 16) | (gif.frames[0]![index + 1]! << 8) | gif.frames[0]![index + 2]!;
      if (rgb !== 0x141824 && rgb !== 0x1b2132) nonBackground += 1;
    }
    assert.ok(nonBackground > 1000, `${entry.id} showcase frame contains sprite pixels`);
  }
});

test('single-bundle mode renders only the requested character', (t: TestContext) => {
  const out = mkdtempSync(join(tmpdir(), 'pxs-gen-showcase-single-'));
  t.after(() => rmSync(out, { recursive: true, force: true }));
  runRender(['--bundle', 'fixtures/starter-humanoid/character.json', '--out', out]);
  assert.equal(existsSync(join(out, 'showcase-starter-humanoid.png')), true);
  assert.equal(existsSync(join(out, 'showcase-starter-humanoid-idle.gif')), true);
  assert.equal(existsSync(join(out, 'pxs-gen-hero.png')), false);
  assert.equal(existsSync(join(out, 'showcase-provenance.json')), false);
  const pngBytes = readFileSync(join(out, 'showcase-starter-humanoid.png'));
  assert.equal(
    sha256(pngBytes),
    committedDigest(join(ASSETS, 'showcase-starter-humanoid.png'), pngBytes, 'showcase-starter-humanoid.png'),
  );
  const gifBytes = readFileSync(join(out, 'showcase-starter-humanoid-idle.gif'));
  assert.equal(
    sha256(gifBytes),
    committedDigest(join(ASSETS, 'showcase-starter-humanoid-idle.gif'), gifBytes, 'showcase-starter-humanoid-idle.gif'),
  );
});
