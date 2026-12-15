import { SCHEMA_VERSION } from '@pxs-gen/protocol';
import type { CharacterBundle } from '@pxs-gen/protocol';

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child);
  }
  return value;
}

const sharedBundle: CharacterBundle = {
  schemaVersion: SCHEMA_VERSION,
  id: 'shared.hero',
  rig: {
    id: 'humanoid.standard',
    referenceHeight: 1,
    facing: { mode: '2dir', canonicalDirection: 'e' },
    sockets: {
      root: { pivot: [0, 0, 0] },
      torso: { parent: 'root', pivot: [0, 0.5, 0], inheritTransform: 'full' },
      head: { parent: 'torso', pivot: [0, 0.5, 0], inheritTransform: 'full' },
      arm: { parent: 'torso', pivot: [0.25, 0.25, 0], inheritTransform: 'full' },
      hand: { parent: 'arm', pivot: [0.25, 0, 0], inheritTransform: 'full', inheritPose: true },
    },
    slots: {
      body: { socket: 'torso', group: 'body', required: true },
      head: { socket: 'head', group: 'body' },
      arm: { socket: 'arm', group: 'gear' },
    },
    extensions: {
      'pxs.rig2d': {
        defaultProjection: { cellWidth: 16, cellHeight: 16, groundY: 12, pixelsPerUnit: 8 },
        batches: [
          { id: 'body', slots: ['body'] },
          { id: 'head', slots: ['head'] },
          { id: 'arm', slots: ['arm'] },
        ],
      },
      'pxs.rig3d': { transparentSortOrder: ['body', 'head', 'arm'] },
    },
  },
  palette: {
    id: 'hero',
    name: 'Hero',
    slots: {
      armor: { baseColor: [80, 120, 200, 255] },
      skin: { baseColor: [200, 150, 130, 255] },
    },
    extensions: {
      'pxs.shading2d': { ink: [20, 20, 20, 255], defaultOutlineStyle: 'classic_ink' },
      'pxs.pbr': {
        defaultShading: 'flat',
        silhouetteOutline: false,
        slotParams: {
          armor: { roughness: 0.5, metallic: 0.1, emissive: [40, 20, 10, 0] },
          skin: { emissive: [10, 10, 10, 0] },
        },
      },
    },
  },
  parts: {
    body: {
      id: 'body',
      name: 'Body',
      slot: 'body',
      representations: {
        'pxs-2d': {
          anchor: [0, 0],
          symbols: { A: { kind: 'color', slot: 'armor' } },
          grid: ['A', 'A'],
        },
        'vox-3d': {
          pivot: [0, 0, 0],
          voxelSize: 0.25,
          voxels: [
            [0, 0, 0, 'armor'],
            [0, -1, 0, 'armor'],
          ],
        },
      },
    },
    head: {
      id: 'head',
      name: 'Head',
      slot: 'head',
      representations: {
        'pxs-2d': {
          anchor: [0, 0],
          symbols: { s: { kind: 'color', slot: 'skin' } },
          grid: ['s'],
        },
        'vox-3d': { pivot: [0, 0, 0], voxelSize: 0.25, voxels: [[0, 0, 0, 'skin']] },
      },
    },
    arm: {
      id: 'arm',
      name: 'Arm',
      slot: 'arm',
      representations: {
        'pxs-2d': {
          anchor: [0, 0],
          symbols: { A: { kind: 'color', slot: 'armor' } },
          grid: ['A'],
          variants: { strike: { anchor: [0, 0], grid: ['A', 'A'] } },
        },
        'vox-3d': {
          pivot: [0, 0, 0],
          voxelSize: 0.25,
          voxels: [[0, 0, 0, 'armor']],
          variants: {
            ready: { voxels: [[0, 0, 0, 'armor']] },
            strike: {
              voxels: [
                [0, 0, 0, 'armor'],
                [0, 1, 0, 'armor'],
              ],
            },
          },
        },
      },
    },
  },
  actions: {
    greet: { id: 'greet', name: 'Greet', priority: 0, loop: false, clipId: 'greet' },
  },
  clips: {
    greet: {
      id: 'greet',
      loop: false,
      frames: [
        { durationMs: 100, sockets: { arm: { pose: 'ready', translate: [0, 0, 0] } } },
        { durationMs: 100, sockets: { arm: { pose: 'strike', translate: [0.25, 0, 0] } } },
      ],
    },
  },
  equipment: { body: 'body', head: 'head', arm: 'arm' },
};

export const SHARED_BUNDLE: CharacterBundle = deepFreeze(sharedBundle);
