import { createApp, defineComponent, h } from 'vue';
import { SCHEMA_VERSION } from 'pxs-gen/protocol';
import type { CharacterBundle } from 'pxs-gen/protocol';
import { usePxsCharacter } from './usePxsCharacter.ts';

const BUNDLE: CharacterBundle = {
  schemaVersion: SCHEMA_VERSION,
  id: 'example.hero',
  rig: {
    id: 'humanoid.standard',
    referenceHeight: 1,
    facing: { mode: '2dir', canonicalDirection: 'e' },
    sockets: { root: { pivot: [0, 0, 0] } },
    slots: { body: { socket: 'root', group: 'body' } },
    extensions: {
      'pxs.rig2d': {
        defaultProjection: { cellWidth: 16, cellHeight: 16, groundY: 12, pixelsPerUnit: 8 },
        batches: [{ id: 'body', slots: ['body'] }],
      },
    },
  },
  palette: {
    id: 'hero',
    name: 'Hero',
    slots: { armor: { baseColor: [80, 120, 200, 255] } },
    extensions: { 'pxs.shading2d': { ink: [20, 20, 20, 255] } },
  },
  parts: {
    body: {
      id: 'body',
      name: 'Body',
      slot: 'body',
      representations: {
        'pxs-2d': { anchor: [0, 0], symbols: { A: { kind: 'color', slot: 'armor' } }, grid: ['A'] },
      },
    },
  },
  actions: {
    idle: { id: 'idle', priority: 0, loop: true, clipId: 'idle' },
    greet: { id: 'greet', priority: 1, loop: false, clipId: 'greet' },
  },
  clips: {
    idle: { id: 'idle', loop: true, frames: [{ durationMs: 100, sockets: {} }] },
    greet: { id: 'greet', loop: false, frames: [{ durationMs: 100, sockets: {} }] },
  },
  equipment: { body: 'body' },
};

const App = defineComponent({
  setup() {
    const { canvasRef } = usePxsCharacter({ bundle: BUNDLE, action: 'idle' });
    return () => h('canvas', { ref: canvasRef, style: { imageRendering: 'pixelated' } });
  },
});

const root = document.getElementById('root');
if (root) createApp(App).mount(root);
