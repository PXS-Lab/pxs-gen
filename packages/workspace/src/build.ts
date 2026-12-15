import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { canonicalStringify } from '@pxs-gen/protocol';
import type { CharacterBundle, DirectionId } from '@pxs-gen/protocol';
import { bakeCharacter } from '@pxs-gen/pixel';
import type { BakedCharacter, BakedVariant, PixelCharacter, PixelFrame } from '@pxs-gen/pixel';

import { WorkspaceError } from './transaction.ts';

interface BundleSource {
  readBundle(): CharacterBundle;
}

function admittedFacings(bundle: CharacterBundle): DirectionId[] {
  switch (bundle.rig.facing.mode) {
    case '2dir': return ['e', 'w'];
    case '4dir': return ['e', 'w', 'n', 's'];
    case '8dir':
    case '3d': return ['e', 'w', 'n', 's', 'ne', 'nw', 'se', 'sw'];
  }
}

function encodeRgba(rgba: Uint8Array | Uint8ClampedArray): string {
  return Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength).toString('base64');
}

function decodeRgba(value: unknown): Uint8ClampedArray {
  if (typeof value !== 'string') throw new Error('rgba must be a base64 string');
  return new Uint8ClampedArray(Buffer.from(value, 'base64'));
}

function serializeCharacter(character: PixelCharacter): unknown {
  return {
    ...character,
    atlas: { ...character.atlas, rgba: encodeRgba(character.atlas.rgba) },
    frames: Object.fromEntries(Object.entries(character.frames).map(([actionId, frames]) => [
      actionId,
      frames.map((frame) => ({ ...frame, rgba: encodeRgba(frame.rgba) })),
    ])),
  };
}

function deserializeCharacter(value: unknown): PixelCharacter {
  if (typeof value !== 'object' || value === null) throw new Error('character must be an object');
  const record = value as Record<string, unknown>;
  if (typeof record.styleId !== 'string' || typeof record.atlas !== 'object' || record.atlas === null || typeof record.frames !== 'object' || record.frames === null) {
    throw new Error('compiled character is malformed');
  }
  const atlas = record.atlas as Record<string, unknown>;
  if (!Number.isInteger(atlas.width) || !Number.isInteger(atlas.height)) throw new Error('atlas dimensions are malformed');
  const frames: Record<string, PixelFrame[]> = {};
  for (const [actionId, entries] of Object.entries(record.frames)) {
    if (!Array.isArray(entries)) throw new Error('frames must be arrays');
    frames[actionId] = entries.map((entry) => {
      if (typeof entry !== 'object' || entry === null) throw new Error('frame must be an object');
      const frame = entry as Record<string, unknown>;
      if (
        typeof frame.actionId !== 'string' ||
        !Number.isInteger(frame.frameIndex) ||
        !Number.isInteger(frame.width) ||
        !Number.isInteger(frame.height) ||
        !Number.isFinite(frame.durationMs)
      ) throw new Error('frame metadata is malformed');
      return {
        actionId: frame.actionId,
        frameIndex: frame.frameIndex as number,
        width: frame.width as number,
        height: frame.height as number,
        durationMs: frame.durationMs as number,
        rgba: decodeRgba(frame.rgba),
        state: frame.state as PixelFrame['state'],
      };
    });
  }
  return {
    atlas: { width: atlas.width as number, height: atlas.height as number, rgba: decodeRgba(atlas.rgba) },
    frames,
    styleId: record.styleId,
  };
}

export async function writeBuild(workspace: BundleSource, outDir: string): Promise<{ source: string; baked: string }> {
  const bundle = workspace.readBundle();
  const baked = bakeCharacter(bundle, [{}, ...admittedFacings(bundle).map((facing) => ({ facing }))]);
  const source = join(outDir, 'character.source.json');
  const bakedPath = join(outDir, 'character.baked.json');
  await mkdir(outDir, { recursive: true });
  await writeFile(source, canonicalStringify(bundle), 'utf8');
  await writeFile(bakedPath, canonicalStringify({
    schema: 'pxs-gen/baked-json/1',
    baked: {
      ...baked,
      variants: baked.variants.map((variant: BakedVariant) => ({ ...variant, character: serializeCharacter(variant.character) })),
    },
  }), 'utf8');
  return { source, baked: bakedPath };
}

export async function readBakedBuild(path: string): Promise<BakedCharacter> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    throw new WorkspaceError('WORKSPACE_INVALID', `cannot read baked build "${path}"`, error);
  }
  try {
    if (typeof parsed !== 'object' || parsed === null) throw new Error('build must be an object');
    const envelope = parsed as Record<string, unknown>;
    if (envelope.schema !== 'pxs-gen/baked-json/1') throw new Error('unsupported baked JSON schema');
    const baked = envelope.baked;
    if (typeof baked !== 'object' || baked === null) throw new Error('missing baked character');
    const record = baked as Record<string, unknown>;
    if (record.schema !== 'pxs-gen/baked/1' || typeof record.contentHash !== 'string' || typeof record.bundle !== 'object' || record.bundle === null || !Array.isArray(record.variants)) {
      throw new Error('baked character is malformed');
    }
    return {
      schema: 'pxs-gen/baked/1',
      contentHash: record.contentHash,
      bundle: record.bundle as CharacterBundle,
      variants: record.variants.map((entry) => {
        if (typeof entry !== 'object' || entry === null) throw new Error('variant must be an object');
        const variant = entry as Record<string, unknown>;
        if (typeof variant.compileHash !== 'string' || typeof variant.hideEquipment !== 'boolean') throw new Error('variant metadata is malformed');
        return {
          facing: (variant.facing ?? null) as DirectionId | null,
          hideEquipment: variant.hideEquipment,
          compileHash: variant.compileHash,
          character: deserializeCharacter(variant.character),
        };
      }),
    };
  } catch (error) {
    throw new WorkspaceError('WORKSPACE_INVALID', `invalid baked build "${path}"`, error);
  }
}
