import { createApp, defineComponent, h } from 'vue';
import type { V2Bundle } from 'pxs-gen/protocol';
import { usePxsCharacter } from './usePxsCharacter.ts';

const BUNDLE: V2Bundle = {
  schemaVersion: 'pxs-gen/2.0',
  id: 'example.hero',
  base: 'humanoid-64',
  actionLib: '2.0.0',
  palette: {
    ramps: { armor: ['#2f4e8a', '#4063a9', '#5078c8'] },
    slotRamps: { helmet: 'armor' },
    outline: 'classic_ink',
    ink: '#141414',
  },
  parts: {
    helmet: {
      id: 'example-helmet',
      slot: 'helmet',
      raster: { default: { grid: ['33'], anchor: [0, 0] } },
    },
  },
  equipment: { helmet: 'example-helmet' },
};

const App = defineComponent({
  setup() {
    const { canvasRef } = usePxsCharacter({ bundle: BUNDLE, action: 'idle' });
    return () => h('canvas', { ref: canvasRef, style: { imageRendering: 'pixelated' } });
  },
});

const root = document.getElementById('root');
if (root) createApp(App).mount(root);
