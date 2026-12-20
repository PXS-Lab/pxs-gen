import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { encodeRigIndices } from '@pxs-gen/runtime';
import type { RigCharacterBundle, VfxRef } from '@pxs-gen/runtime';
import { RigController } from '../src/index.ts';

function makeVfxBank(cell: number) {
  const indices = new Uint8Array(cell * cell);
  indices[0] = 1;
  const palette: [number, number, number][] = [[0, 0, 0], [255, 32, 16]];
  return {
    schemaVersion: 'vfx-bank/1',
    assets: {
      test_dot: {
        schemaVersion: 'vfx-asset/1',
        id: 'test_dot',
        label: 'Test Dot',
        frameDurationMs: 100,
        loop: true,
        cell,
        strip: {
          width: cell,
          height: cell,
          transparentIndex: 0,
          palette,
          indices: encodeRigIndices(indices, 'rle-b64/1').data,
          codec: 'rle-b64/1',
          groups: ['outline', 'glow', 'core', 'accent'],
          luts: { original: palette, ember: palette, frost: palette, forest: palette },
        },
      },
    },
  } as const;
}

function loadBundleWithVfx(): RigCharacterBundle {
  const url = new URL('../../workspace/rigs/side_chibi_64_mvp/rig.json', import.meta.url);
  const bundle = JSON.parse(readFileSync(url, 'utf8')) as RigCharacterBundle;
  const idle = bundle.actions.idle!;
  const vfxRef: VfxRef = {
    vfxId: 'test_dot',
    layer: 'front',
    triggerFrame: 0,
    anchor: { x: bundle.cell / 2, y: bundle.cell / 2 },
  };
  idle.taxonomy = {
    ...idle.taxonomy,
    category: idle.taxonomy?.category ?? 'social',
    vfxRefs: [vfxRef],
  } as typeof idle.taxonomy;
  return bundle;
}

test('RigController forwards VFX options and preserves disabled legacy pixels', () => {
  const bundle = loadBundleWithVfx();
  const vfxBank = makeVfxBank(bundle.cell);
  const legacy = new RigController({ bundle, paused: true });
  const enabled = new RigController({ bundle, paused: true, vfxBank });
  const disabled = new RigController({ bundle, paused: true, vfxBank, showVfx: false });

  const legacyPixels = legacy.player.renderFrame().rgba;
  assert.deepEqual(Array.from(enabled.player.renderFrame().rgba.slice(0, 4)), [255, 32, 16, 255]);
  assert.deepEqual(Array.from(disabled.player.renderFrame().rgba), Array.from(legacyPixels));
});
