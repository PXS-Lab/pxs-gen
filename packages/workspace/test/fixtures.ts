import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { TestContext } from 'node:test';

import { canonicalStringify } from '@pxs-gen/protocol';
import type { V2Bundle, V2Part } from '@pxs-gen/protocol';

export const ARMOR_RGBA = [128, 128, 128, 255] as [number, number, number, number];

export function part(
  id: string,
  slot: V2Part['slot'],
  grid: string[] = ['1'],
  anchor: [number, number] = [0, 0],
): V2Part {
  return { id, slot, raster: { default: { grid, anchor } } };
}

export function fixtureBundle(): V2Bundle {
  return {
    schemaVersion: 'pxs-gen/2.0',
    id: 'test-hero',
    base: 'humanoid-64',
    actionLib: '2.0.0',
    palette: {
      ramps: {
        armor: ['#808080', '#a0a0a0', '#c0c0c0'],
        skin: ['#8a5a48', '#c89682', '#e0b09a'],
      },
      slotRamps: {
        helmet: 'armor',
        hair: 'armor',
        chest: 'armor',
      },
      outline: 'classic_ink',
      ink: '#141414',
    },
    parts: {
      helmet: part('helmet', 'helmet', ['11']),
      hair: {
        id: 'hair',
        slot: 'hair',
        raster: {
          default: { grid: ['1', '1'], anchor: [0, 0] },
          poses: {
            windup: { grid: ['111', '111', '111'], anchor: [1, 1] },
          },
        },
      },
    },
    equipment: { helmet: 'helmet' },
  };
}

export function workspaceFiles(bundle: V2Bundle = fixtureBundle()): Record<string, string> {
  return { 'character.json': canonicalStringify(bundle) };
}

export async function writeWorkspaceFiles(root: string, files: Record<string, string>): Promise<void> {
  for (const [path, content] of Object.entries(files)) {
    const absolute = join(root, path);
    await mkdir(dirname(absolute), { recursive: true });
    await writeFile(absolute, content, 'utf8');
  }
}

export async function makeWorkspace(
  t: TestContext,
  bundle: V2Bundle = fixtureBundle(),
): Promise<{ root: string; files: Record<string, string> }> {
  const root = await mkdtemp(join(tmpdir(), 'pxs-workspace-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const files = workspaceFiles(bundle);
  await writeWorkspaceFiles(root, files);
  return { root, files };
}
