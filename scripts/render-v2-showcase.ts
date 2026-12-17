/**
 * Deterministic pxs-gen/2.0 showcase renderer.
 *
 * Compiles the six verified character bundles with compileV2Character, renders
 * frames through the core drawFrame contract, and emits PNG/GIF assets plus a
 * provenance manifest with hashes. No external services or third-party bytes.
 */

import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { compileV2Character } from '../packages/pixel/src/index.ts';
import type { V2Frame } from '../packages/pixel/src/index.ts';
import type { V2Bundle } from '../packages/protocol/src/index.ts';
import { drawFrame } from '../packages/render-canvas2d/src/renderer.ts';
import type { PixelDrawingContext } from '../packages/render-canvas2d/src/renderer.ts';
import { encodePng } from '../packages/workspace/src/png.ts';
import { encodeGif } from '../packages/workspace/src/gif.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const SHOWCASE_CHARACTERS = [
  'starter-humanoid', 'knight', 'mage', 'rogue', 'engineer', 'archer',
] as const;
const SCALE = 4;
const TILE = 64 * SCALE;
const HERO_WIDTH = TILE * SHOWCASE_CHARACTERS.length;
const HERO_HEIGHT = 320;
const HERO_TOP = 32;
const GIF_DELAY_MS = 200;
const BG_DARK = [20, 24, 36] as const;
const BG_LIGHT = [27, 33, 50] as const;

export interface ShowcaseAsset {
  path: string;
  sha256: string;
  width: number;
  height: number;
}

export interface ShowcasePngAsset extends ShowcaseAsset {
  action: 'idle';
  frame: number;
  scale: number;
}

export interface ShowcaseGifAsset extends ShowcaseAsset {
  action: 'idle';
  frameCount: number;
  delayMs: number;
  scale: number;
}

export interface ShowcaseCharacter {
  id: string;
  bundle: string;
  bundleSha256: string;
  png: ShowcasePngAsset;
  gif: ShowcaseGifAsset;
}

export interface ShowcaseProvenance {
  schema: 'pxs-gen/showcase-provenance/1';
  renderer: 'scripts/render-v2-showcase.ts';
  sourceKind: 'original';
  license: 'MIT';
  author: 'PXS Lab contributors';
  characters: ShowcaseCharacter[];
  hero: ShowcaseAsset & { scale: number };
}

function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function captureFrame(frame: V2Frame): Uint8ClampedArray {
  const output = new Uint8ClampedArray(frame.width * frame.height * 4);
  const context: PixelDrawingContext = {
    createImageData(width, height) {
      return { data: new Uint8ClampedArray(width * height * 4) };
    },
    putImageData(imageData, x, y) {
      if (typeof imageData !== 'object' || imageData === null || !('data' in imageData)) return;
      const source = imageData.data;
      if (!(source instanceof Uint8ClampedArray)) return;
      for (let row = 0; row < frame.height; row += 1) {
        const targetY = row + y;
        if (targetY < 0 || targetY >= frame.height) continue;
        for (let col = 0; col < frame.width; col += 1) {
          const targetX = col + x;
          if (targetX < 0 || targetX >= frame.width) continue;
          const from = (row * frame.width + col) * 4;
          const to = (targetY * frame.width + targetX) * 4;
          output[to] = source[from]!;
          output[to + 1] = source[from + 1]!;
          output[to + 2] = source[from + 2]!;
          output[to + 3] = source[from + 3]!;
        }
      }
    },
    clearRect(x, y, width, height) {
      for (let row = y; row < y + height; row += 1) {
        if (row < 0 || row >= frame.height) continue;
        for (let col = x; col < x + width; col += 1) {
          if (col < 0 || col >= frame.width) continue;
          output.fill(0, (row * frame.width + col) * 4, (row * frame.width + col) * 4 + 4);
        }
      }
    },
  };
  drawFrame(context, frame, { x: 0, y: 0 });
  return output;
}

function paintBackground(target: Uint8ClampedArray, width: number, height: number): void {
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const color = (((x >> 4) + (y >> 4)) & 1) === 0 ? BG_DARK : BG_LIGHT;
      const at = (y * width + x) * 4;
      target[at] = color[0];
      target[at + 1] = color[1];
      target[at + 2] = color[2];
      target[at + 3] = 255;
    }
  }
}

function blitScaled(
  target: Uint8ClampedArray,
  targetWidth: number,
  source: Uint8ClampedArray,
  offsetX: number,
  offsetY: number,
): void {
  for (let sy = 0; sy < 64; sy += 1) {
    for (let sx = 0; sx < 64; sx += 1) {
      const from = (sy * 64 + sx) * 4;
      const alpha = source[from + 3]!;
      if (alpha === 0) continue;
      const destX = offsetX + sx * SCALE;
      const destY = offsetY + sy * SCALE;
      for (let dy = 0; dy < SCALE; dy += 1) {
        for (let dx = 0; dx < SCALE; dx += 1) {
          const at = ((destY + dy) * targetWidth + (destX + dx)) * 4;
          if (alpha === 255) {
            target[at] = source[from]!;
            target[at + 1] = source[from + 1]!;
            target[at + 2] = source[from + 2]!;
          } else {
            const inverse = 255 - alpha;
            target[at] = Math.round((source[from]! * alpha + target[at]! * inverse) / 255);
            target[at + 1] = Math.round((source[from + 1]! * alpha + target[at + 1]! * inverse) / 255);
            target[at + 2] = Math.round((source[from + 2]! * alpha + target[at + 2]! * inverse) / 255);
          }
          target[at + 3] = 255;
        }
      }
    }
  }
}

function composeTile(frame: V2Frame): Uint8ClampedArray {
  const rgba = captureFrame(frame);
  const tile = new Uint8ClampedArray(TILE * TILE * 4);
  paintBackground(tile, TILE, TILE);
  blitScaled(tile, TILE, rgba, 0, 0);
  return tile;
}

function accentColor(bundle: V2Bundle): readonly [number, number, number] {
  const slotRamp = bundle.palette.slotRamps.weapon ?? bundle.palette.slotRamps.torso;
  const ramp = slotRamp ? bundle.palette.ramps[slotRamp] : undefined;
  const hex = ramp?.[0] ?? Object.values(bundle.palette.ramps)[0]?.[0] ?? '#ffffff';
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
}

function composeHero(entries: readonly { bundle: V2Bundle; frame: V2Frame }[]): Uint8ClampedArray {
  const hero = new Uint8ClampedArray(HERO_WIDTH * HERO_HEIGHT * 4);
  paintBackground(hero, HERO_WIDTH, HERO_HEIGHT);
  entries.forEach((entry, index) => {
    blitScaled(hero, HERO_WIDTH, captureFrame(entry.frame), index * TILE, HERO_TOP);
    const [r, g, b] = accentColor(entry.bundle);
    for (let y = HERO_HEIGHT - 8; y < HERO_HEIGHT; y += 1) {
      for (let x = index * TILE; x < (index + 1) * TILE; x += 1) {
        const at = (y * HERO_WIDTH + x) * 4;
        hero[at] = r;
        hero[at + 1] = g;
        hero[at + 2] = b;
        hero[at + 3] = 255;
      }
    }
  });
  return hero;
}

interface RenderedCharacter {
  id: string;
  bundle: V2Bundle;
  frames: V2Frame[];
  pngBytes: Uint8Array;
  gifBytes: Uint8Array;
}

function renderCharacter(id: string, bundlePath: string): RenderedCharacter {
  const bundle = JSON.parse(readFileSync(bundlePath, 'utf8')) as V2Bundle;
  const character = compileV2Character(bundle);
  const frames = [...character.frames.idle!.frames];
  const pngBytes = encodePng(TILE, TILE, composeTile(frames[0]!));
  const gifBytes = encodeGif(
    frames.map((frame) => ({ rgba: composeTile(frame), delayMs: GIF_DELAY_MS })),
    TILE,
    TILE,
  );
  return { id, bundle, frames, pngBytes, gifBytes };
}

function writeFile(path: string, bytes: Uint8Array | string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, bytes);
}

function renderSingleBundle(bundlePath: string, outDir: string): void {
  const absoluteBundle = resolve(bundlePath);
  const bundle = JSON.parse(readFileSync(absoluteBundle, 'utf8')) as V2Bundle;
  const rendered = renderCharacter(bundle.id, absoluteBundle);
  writeFile(join(outDir, `showcase-${bundle.id}.png`), rendered.pngBytes);
  writeFile(join(outDir, `showcase-${bundle.id}-idle.gif`), rendered.gifBytes);
}

function renderAllCharacters(outDir: string): ShowcaseProvenance {
  const rendered: RenderedCharacter[] = [];
  const bundleHashes = new Map<string, string>();
  for (const id of SHOWCASE_CHARACTERS) {
    const relativeBundle = id === 'starter-humanoid'
      ? 'fixtures/starter-humanoid/character.json'
      : `examples/characters/${id}/character.json`;
    const absoluteBundle = join(REPO_ROOT, relativeBundle);
    bundleHashes.set(id, sha256(readFileSync(absoluteBundle)));
    rendered.push(renderCharacter(id, absoluteBundle));
  }

  const characters: ShowcaseCharacter[] = rendered.map((entry) => {
    const pngPath = `docs/assets/showcase-${entry.id}.png`;
    const gifPath = `docs/assets/showcase-${entry.id}-idle.gif`;
    writeFile(join(outDir, `showcase-${entry.id}.png`), entry.pngBytes);
    writeFile(join(outDir, `showcase-${entry.id}-idle.gif`), entry.gifBytes);
    return {
      id: entry.id,
      bundle: entry.id === 'starter-humanoid'
        ? 'fixtures/starter-humanoid/character.json'
        : `examples/characters/${entry.id}/character.json`,
      bundleSha256: bundleHashes.get(entry.id)!,
      png: {
        path: pngPath,
        sha256: sha256(entry.pngBytes),
        width: TILE,
        height: TILE,
        action: 'idle',
        frame: 0,
        scale: SCALE,
      },
      gif: {
        path: gifPath,
        sha256: sha256(entry.gifBytes),
        width: TILE,
        height: TILE,
        action: 'idle',
        frameCount: entry.frames.length,
        delayMs: GIF_DELAY_MS,
        scale: SCALE,
      },
    };
  });

  const heroBytes = encodePng(
    HERO_WIDTH,
    HERO_HEIGHT,
    composeHero(rendered.map((entry) => ({ bundle: entry.bundle, frame: entry.frames[0]! }))),
  );
  writeFile(join(outDir, 'pxs-gen-hero.png'), heroBytes);
  const provenance: ShowcaseProvenance = {
    schema: 'pxs-gen/showcase-provenance/1',
    renderer: 'scripts/render-v2-showcase.ts',
    sourceKind: 'original',
    license: 'MIT',
    author: 'PXS Lab contributors',
    characters,
    hero: {
      path: 'docs/assets/pxs-gen-hero.png',
      sha256: sha256(heroBytes),
      width: HERO_WIDTH,
      height: HERO_HEIGHT,
      scale: SCALE,
    },
  };
  writeFile(join(outDir, 'showcase-provenance.json'), `${JSON.stringify(provenance, null, 2)}\n`);
  return provenance;
}

function main(argv: readonly string[]): number {
  let all = false;
  let bundle: string | undefined;
  let out = join(REPO_ROOT, 'docs', 'assets');
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    if (flag === '--all') {
      all = true;
    } else if (flag === '--bundle' || flag === '--out') {
      const value = argv[index + 1];
      if (value === undefined || value.startsWith('--')) throw new Error(`missing value for ${flag}`);
      if (flag === '--bundle') bundle = value;
      else out = resolve(value);
      index += 1;
    } else {
      throw new Error(`unknown argument ${flag}`);
    }
  }
  if (all && bundle !== undefined) throw new Error('use either --all or --bundle');
  if (!all && bundle === undefined) throw new Error('pass --all or --bundle <character.json>');
  if (all) {
    const provenance = renderAllCharacters(out);
    process.stdout.write(`${JSON.stringify({ ok: true, outDir: out, characters: provenance.characters.length })}\n`);
  } else {
    renderSingleBundle(bundle!, out);
    process.stdout.write(`${JSON.stringify({ ok: true, outDir: out, bundle })}\n`);
  }
  return 0;
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : '';
if (invokedPath === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2));
}
