import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { encodeRigIndices } from '@pxs-gen/runtime';
import type { RigCharacterBundle, RgbaSprite, VfxRef } from '@pxs-gen/runtime';
import { definePxsRig, RigController } from '../src/index.ts';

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

interface MockRigElement {
  rig: RigCharacterBundle;
  vfxBank: unknown;
  frame: RgbaSprite | null;
  setAttribute(name: string, value: string): void;
  connectedCallback(): void;
  disconnectedCallback(): void;
}

class MockContext {
  createImageData(width: number, height: number): { data: Uint8ClampedArray } {
    return { data: new Uint8ClampedArray(width * height * 4) };
  }

  putImageData(): void {}
  clearRect(): void {}
}

class MockCanvas {
  width = 0;
  height = 0;
  readonly style = { width: '', height: '', imageRendering: '' };
  readonly context = new MockContext();

  getContext(contextId: '2d'): MockContext | null {
    return contextId === '2d' ? this.context : null;
  }
}

class MockHTMLElement {
  readonly attributes = new Map<string, string>();
  readonly children: unknown[] = [];

  attributeChangedCallback?(name: string, oldValue: string | null, value: string | null): void;

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  setAttribute(name: string, value: string): void {
    const oldValue = this.getAttribute(name);
    this.attributes.set(name, value);
    const constructor = this.constructor as { observedAttributes?: readonly string[] };
    if (constructor.observedAttributes?.includes(name)) {
      this.attributeChangedCallback?.(name, oldValue, value);
    }
  }

  appendChild(child: unknown): unknown {
    this.children.push(child);
    return child;
  }
}

test('<pxs-rig> frame getter returns the current VFX runtime frame while paused', () => {
  const registry = new Map<string, unknown>();
  const globalScope = globalThis as Record<string, unknown>;
  const mockGlobals: Record<string, unknown> = {
    customElements: {
      get: (name: string) => registry.get(name),
      define: (name: string, constructor: unknown) => registry.set(name, constructor),
    },
    HTMLElement: MockHTMLElement,
    document: {
      createElement: (tagName: string) => {
        if (tagName !== 'canvas') throw new Error(`unexpected element "${tagName}"`);
        return new MockCanvas();
      },
    },
  };
  const savedGlobals = new Map<string, { present: boolean; value: unknown }>();
  let element: MockRigElement | undefined;
  try {
    for (const [key, value] of Object.entries(mockGlobals)) {
      savedGlobals.set(key, { present: Object.hasOwn(globalScope, key), value: globalScope[key] });
      globalScope[key] = value;
    }
    assert.equal(definePxsRig(), true);
    const Constructor = registry.get('pxs-rig') as new () => MockRigElement;
    const bundle = loadBundleWithVfx();
    const vfxBank = makeVfxBank(bundle.cell);
    element = new Constructor();
    element.setAttribute('paused', 'true');
    element.rig = bundle;
    element.vfxBank = vfxBank;
    element.connectedCallback();

    const expected = new RigController({ bundle, vfxBank, paused: true }).player;
    expected.step(0);
    expected.setDirection('R');
    expected.setOutfit(null);
    expected.setWeapon(null);
    if (expected.getSchema().equipmentSlots.some((slot) => slot.id === 'headgear')) {
      expected.setHat(null);
    }
    expected.setPalette('original');
    assert.ok(element.frame, '<pxs-rig> exposes its current frame');
    assert.deepEqual(element.frame, expected.renderFrame());
  } finally {
    element?.disconnectedCallback();
    for (const [key, saved] of savedGlobals) {
      if (saved.present) globalScope[key] = saved.value;
      else delete globalScope[key];
    }
  }
});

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
