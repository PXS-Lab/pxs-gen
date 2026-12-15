import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestContext } from 'node:test';

import { SCHEMA_VERSION } from '@pxs-gen/protocol';
import type { CharacterBundle, PartAsset } from '@pxs-gen/protocol';
import { importConceptPng, type CraftTier } from '@pxs-gen/craft';
import { SYNTHETIC_PALETTE, SYNTHETIC_SLOTS, syntheticConcept } from '../../../scripts/aesthetic-poc/lib/synthetic-concept.ts';
import { decodePng } from '../src/png.ts';

export const ARMOR = [128, 128, 128, 255] as [number, number, number, number];
export const SKIN = [200, 150, 130, 255] as [number, number, number, number];
export const INK = [20, 20, 20, 255] as [number, number, number, number];

export function fixtureBundle(): CharacterBundle {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: 'test.hero',
    rig: {
      id: 'test.humanoid',
      referenceHeight: 1,
      facing: { mode: '2dir', canonicalDirection: 'e' },
      sockets: {
        root: { pivot: [0, 0, 0] },
        head: { parent: 'root', pivot: [0, 0.5, 0] },
      },
      slots: {
        body: { socket: 'root', group: 'body' },
        head: { socket: 'head', group: 'gear' },
      },
      extensions: {
        'pxs.rig2d': {
          defaultProjection: { cellWidth: 8, cellHeight: 8, groundY: 6, pixelsPerUnit: 8 },
          facingMirrors: { w: true },
          batches: [
            { id: 'body', slots: ['body'], outlinePolicy: 'none' },
            { id: 'head', slots: ['head'], outlinePolicy: 'none' },
          ],
        },
      },
    },
    palette: {
      id: 'test.palette',
      name: 'Test',
      slots: {
        armor: { baseColor: ARMOR },
        skin: { baseColor: SKIN },
      },
      extensions: { 'pxs.shading2d': { ink: INK } },
    },
    parts: {
      torso: part('torso', 'body', ['AA']),
      helmet: part('helmet', 'head', ['s']),
    },
    actions: {
      idle: {
        id: 'idle',
        priority: 0,
        loop: true,
        clipId: 'idle',
        events: [{ id: 'hit', atMs: 150, type: 'custom_action' }],
        volumes: [
          {
            id: 'hurt',
            kind: 'hurtbox',
            startMs: 50,
            endMs: 250,
            shape: { type: 'box', center: [0, 0.5, 0], size: [0.5, 0.5, 0] },
          },
        ],
      },
    },
    clips: {
      idle: {
        id: 'idle',
        loop: true,
        frames: [
          { durationMs: 100, sockets: {} },
          { durationMs: 100, sockets: {} },
        ],
      },
    },
    equipment: { body: 'torso', head: 'helmet' },
  };
}

export function part(id: string, slot: string, grid: string[]): PartAsset {
  return {
    id,
    name: id,
    slot,
    representations: {
      'pxs-2d': {
        anchor: [0, 0],
        noOutline: true,
        symbols: {
          A: { kind: 'color', slot: 'armor', rgba: ARMOR },
          s: { kind: 'color', slot: 'skin', rgba: SKIN },
        },
        grid,
      },
    },
  };
}

export function workspaceFiles(bundle: CharacterBundle = fixtureBundle()): Record<string, string> {
  const { parts, ...character } = bundle;
  const files: Record<string, string> = { 'character.json': JSON.stringify(character) };
  for (const id of Object.keys(parts).sort()) files[`parts/${id}.json`] = JSON.stringify(parts[id]);
  return files;
}

export async function writeWorkspaceFiles(root: string, files: Record<string, string>): Promise<void> {
  await mkdir(join(root, 'parts'), { recursive: true });
  for (const [path, content] of Object.entries(files)) {
    await mkdir(join(root, path, '..'), { recursive: true });
    await writeFile(join(root, path), content);
  }
}

export async function makeWorkspace(
  t: TestContext,
  bundle: CharacterBundle = fixtureBundle(),
): Promise<{ root: string; files: Record<string, string> }> {
  const root = await mkdtemp(join(tmpdir(), 'pxs-workspace-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const files = workspaceFiles(bundle);
  await writeWorkspaceFiles(root, files);
  return { root, files };
}

export function syntheticConceptPng(size = 120): Uint8Array {
  return syntheticConcept(size, { pitch: 1, antiAlias: true });
}

const CONCEPT_PROJECTION: Record<CraftTier, { cellWidth: number; cellHeight: number; groundY: number; pixelsPerUnit: number }> = {
  48: { cellWidth: 48, cellHeight: 48, groundY: 44, pixelsPerUnit: 40 },
  72: { cellWidth: 72, cellHeight: 72, groundY: 66, pixelsPerUnit: 60 },
  128: { cellWidth: 128, cellHeight: 128, groundY: 118, pixelsPerUnit: 108 },
  256: { cellWidth: 256, cellHeight: 256, groundY: 240, pixelsPerUnit: 224 },
};

export function conceptBundle(tier: CraftTier = 48): CharacterBundle {
  const decoded = decodePng(syntheticConceptPng(), { maxDimension: 4096 });
  const slotCenters = Object.fromEntries(
    Object.entries(SYNTHETIC_PALETTE.slots).map(([name, slot]) => [name, slot.baseColor]),
  );
  const imported = importConceptPng(decoded, {
    targetSize: tier,
    allowedSlots: SYNTHETIC_SLOTS,
    slotCenters,
    colorMode: 'adaptive',
  });
  const projection = CONCEPT_PROJECTION[tier];
  return {
    schemaVersion: SCHEMA_VERSION,
    id: 'test.concept',
    rig: {
      id: 'test.concept.humanoid',
      referenceHeight: 1,
      facing: { mode: '2dir', canonicalDirection: 'e' },
      sockets: {
        root: { pivot: [0, 0, 0] },
        body: { parent: 'root', pivot: [0, 0, 0] },
      },
      slots: { body: { socket: 'body', group: 'body' } },
      extensions: {
        'pxs.rig2d': {
          defaultProjection: projection,
          facingMirrors: { w: true },
          batches: [{ id: 'body', slots: ['body'], outlinePolicy: 'none' }],
        },
      },
    },
    palette: {
      id: 'test.concept.palette',
      name: 'Concept palette',
      slots: Object.fromEntries(
        Object.entries(SYNTHETIC_PALETTE.slots).map(([name, slot]) => [name, { baseColor: slot.baseColor }]),
      ),
      extensions: { 'pxs.shading2d': { ink: SYNTHETIC_PALETTE.ink } },
    },
    parts: {
      body: {
        id: 'body',
        name: 'body',
        slot: 'body',
        representations: {
          'pxs-2d': {
            anchor: [Math.floor(tier / 2), projection.groundY],
            noOutline: true,
            symbols: imported.symbols,
            grid: imported.grid,
          },
        },
      },
    },
    actions: {
      idle: { id: 'idle', priority: 0, loop: true, clipId: 'idle' },
    },
    clips: {
      idle: { id: 'idle', loop: true, frames: [{ durationMs: 100, sockets: {} }] },
    },
    equipment: { body: 'body' },
  };
}

export function staticConceptBundle(): CharacterBundle {
  const bundle = conceptBundle(48);
  bundle.clips.idle.frames.push({ durationMs: 100, sockets: {} });
  return bundle;
}

