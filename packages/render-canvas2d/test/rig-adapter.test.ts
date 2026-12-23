import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { createRigPlayer, encodeRigIndices, transcodeRigBundle } from '@pxs-gen/runtime';
import type { RigCharacterBundle, RigRenderState, RgbaSprite, VfxRef } from '@pxs-gen/runtime';
import { definePxsRig, drawRigFrame, RigController } from '../src/index.ts';
import type { FrameScheduler } from '../src/index.ts';

interface DrawCall {
  image: { data: Uint8ClampedArray };
  x: number;
  y: number;
}

class MockContext {
  readonly draws: DrawCall[] = [];
  readonly clears: { x: number; y: number; width: number; height: number }[] = [];

  createImageData(width: number, height: number): { data: Uint8ClampedArray } {
    return { data: new Uint8ClampedArray(width * height * 4) };
  }

  putImageData(image: { data: Uint8ClampedArray }, x: number, y: number): void {
    this.draws.push({ image, x, y });
  }

  clearRect(x: number, y: number, width: number, height: number): void {
    this.clears.push({ x, y, width, height });
  }

  get lastDraw(): DrawCall {
    const draw = this.draws[this.draws.length - 1];
    assert.ok(draw, 'expected at least one putImageData call');
    return draw;
  }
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

interface MockElementCallbacks {
  attributeChangedCallback?(name: string, oldValue: string | null, value: string | null): void;
}

class MockHTMLElement {
  readonly attributes = new Map<string, string>();
  readonly children: unknown[] = [];

  getAttribute(name: string): string | null {
    return this.attributes.has(name) ? this.attributes.get(name)! : null;
  }

  setAttribute(name: string, value: string): void {
    const oldValue = this.getAttribute(name);
    const nextValue = String(value);
    this.attributes.set(name, nextValue);
    this.notifyAttributeChanged(name, oldValue, nextValue);
  }

  removeAttribute(name: string): void {
    const oldValue = this.getAttribute(name);
    this.attributes.delete(name);
    this.notifyAttributeChanged(name, oldValue, null);
  }

  private notifyAttributeChanged(name: string, oldValue: string | null, value: string | null): void {
    const constructor = this.constructor as { observedAttributes?: readonly string[] };
    if (!constructor.observedAttributes?.includes(name)) return;
    const callbacks = this as unknown as MockElementCallbacks;
    callbacks.attributeChangedCallback?.(name, oldValue, value);
  }

  appendChild(child: unknown): unknown {
    this.children.push(child);
    return child;
  }
}

class MockRaf {
  readonly pending = new Map<number, (timestamp: number) => number>();
  nextId = 1;
  requests = 0;
  cancels = 0;

  request = (callback: (timestamp: number) => number): number => {
    const handle = this.nextId++;
    this.pending.set(handle, callback);
    this.requests += 1;
    return handle;
  };

  cancel = (handle: number): void => {
    this.cancels += 1;
    this.pending.delete(handle);
  };

  reset(): void {
    this.pending.clear();
    this.requests = 0;
    this.cancels = 0;
  }

  tick(timestamp: number): void {
    const callbacks = [...this.pending.values()];
    this.pending.clear();
    for (const callback of callbacks) callback(timestamp);
  }
}

class MockScheduler implements FrameScheduler {
  readonly pending = new Map<number, (timestamp: number) => number>();
  nextId = 1;
  requests = 0;
  readonly cancelled: number[] = [];

  requestAnimationFrame(callback: (timestamp: number) => number): number {
    const handle = this.nextId++;
    this.pending.set(handle, callback);
    this.requests += 1;
    return handle;
  }

  cancelAnimationFrame(handle: number): void {
    this.cancelled.push(handle);
    this.pending.delete(handle);
  }

  tick(timestamp: number): void {
    const callbacks = [...this.pending.values()];
    this.pending.clear();
    for (const callback of callbacks) callback(timestamp);
  }
}

const registry = new Map<string, unknown>();
const raf = new MockRaf();
const globalScope = globalThis as Record<string, unknown>;
const mockGlobals: Record<string, unknown> = {
  customElements: {
    get(name: string): unknown {
      return registry.get(name);
    },
    define(name: string, constructor: unknown): void {
      registry.set(name, constructor);
    },
  },
  HTMLElement: MockHTMLElement,
  document: {
    createElement(tagName: string): MockCanvas {
      if (tagName !== 'canvas') throw new Error(`unexpected element "${tagName}"`);
      return new MockCanvas();
    },
  },
  requestAnimationFrame: raf.request,
  cancelAnimationFrame: raf.cancel,
};
const savedGlobals = new Map<string, { present: boolean; value: unknown }>();
for (const key of Object.keys(mockGlobals)) {
  savedGlobals.set(key, { present: Object.hasOwn(globalScope, key), value: globalScope[key] });
  globalScope[key] = mockGlobals[key];
}
after(() => {
  for (const [key, saved] of savedGlobals) {
    if (saved.present) globalScope[key] = saved.value;
    else delete globalScope[key];
  }
});

const firstDefine = definePxsRig();
const secondDefine = definePxsRig();

function loadRig(name: string): RigCharacterBundle {
  const url = new URL(`../../workspace/rigs/${name}/rig.json`, import.meta.url);
  return JSON.parse(readFileSync(url, 'utf8')) as RigCharacterBundle;
}

const sideRig = loadRig('side_chibi_64_mvp');
const cozyRig = loadRig('cozy_48_pilot');
const quadRig = loadRig('quad_pet_64_shiba');
const sideRigWithHat = (() => {
  const next = structuredClone(sideRig);
  delete next.slotSchema;
  delete next.outfits.adventurer_tunic?.composition;
  const grimoire = next.weapons.spirit_grimoire!;
  next.weapons = {
    spirit_grimoire: structuredClone(grimoire),
    iron_sword: {
      ...structuredClone(grimoire),
      id: 'iron_sword',
      label: 'Iron Sword',
      socket: 'hand_R',
      weaponClass: 'sword',
      grip: '1h',
      compatibleSlots: ['hand_R', 'hand_L', 'weapon_float', 'back'],
    },
    crystal_staff: {
      ...structuredClone(grimoire),
      id: 'crystal_staff',
      label: 'Crystal Staff',
      socket: 'hand_R',
      weaponClass: 'staff',
      grip: '1h',
      compatibleSlots: ['hand_R', 'hand_L', 'weapon_float', 'back'],
    },
    silver_rapier: {
      ...structuredClone(grimoire),
      id: 'silver_rapier',
      label: 'Silver Rapier',
      socket: 'hand_R',
      weaponClass: 'rapier',
      grip: '1h',
      compatibleSlots: ['hand_R', 'hand_L', 'weapon_float', 'back'],
    },
    twin_dagger: {
      ...structuredClone(grimoire),
      id: 'twin_dagger',
      label: 'Twin Dagger',
      socket: 'hand_R',
      weaponClass: 'dual',
      grip: '1h',
      compatibleSlots: ['hand_R', 'hand_L', 'weapon_float', 'back'],
    },
    mini_pack: structuredClone(quadRig.weapons.mini_pack!),
  };
  next.outfits = {
    ...next.outfits,
    mage_robe: { id: 'mage_robe', label: 'Mage Robe' },
  };
  for (const action of Object.values(next.actions)) {
    if (action.outfits?.adventurer_tunic) {
      action.outfits.mage_robe = structuredClone(action.outfits.adventurer_tunic);
    }
  }
  next.hats.cozy_hat = structuredClone(cozyRig.hats.cozy_hat!);
  return next;
})();
const studioRig = loadRig('studio_64_pilot');

interface MockRigElement extends MockHTMLElement {
  rig: RigCharacterBundle | null;
  vfxBank: unknown;
  connectedCallback(): void;
  disconnectedCallback(): void;
}

function mountRig(bundle: RigCharacterBundle, attributes: Record<string, string> = {}) {
  const Constructor = registry.get('pxs-rig') as new () => MockRigElement;
  const element = new Constructor();
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.rig = bundle;
  element.connectedCallback();
  const canvas = element.children[0] as MockCanvas;
  return { element, canvas, context: canvas.context };
}

function expectedPlayerFor(bundle: RigCharacterBundle) {
  const player = createRigPlayer(bundle);
  const schema = player.getSchema();
  player.setDirection(bundle.profile === 'side_chibi_64' ? 'R' : 'S');
  player.setOutfit(null);
  if (schema.primaryWeaponSlot !== null) player.setWeapon(null);
  if (schema.equipmentSlots.some((slot) => slot.id === 'headgear')) player.setHat(null);
  player.setPalette('original');
  return player;
}

function flipHorizontally(sprite: RgbaSprite): RgbaSprite {
  const rgba = new Uint8Array(sprite.rgba.length);
  for (let y = 0; y < sprite.height; y += 1) {
    for (let x = 0; x < sprite.width; x += 1) {
      const src = (y * sprite.width + x) * 4;
      const dst = (y * sprite.width + (sprite.width - 1 - x)) * 4;
      rgba.set(sprite.rgba.subarray(src, src + 4), dst);
    }
  }
  return { width: sprite.width, height: sprite.height, rgba };
}

function makeSprite(width: number, height: number): RgbaSprite {
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < rgba.length; i += 1) rgba[i] = (i * 7 + 1) % 256;
  return { width, height, rgba };
}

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

function bundleWithVfx(bundle: RigCharacterBundle): RigCharacterBundle {
  const next = structuredClone(bundle);
  const idle = next.actions.idle!;
  const vfxRef: VfxRef = {
    vfxId: 'test_dot',
    layer: 'front',
    triggerFrame: 0,
    anchor: { x: next.cell / 2, y: next.cell / 2 },
  };
  idle.taxonomy = {
    ...idle.taxonomy,
    category: idle.taxonomy?.category ?? 'social',
    vfxRefs: [vfxRef],
  } as typeof idle.taxonomy;
  return next;
}

test('drawRigFrame copies pixels at the requested offset and mirrors rows when flipped', () => {
  const sprite = makeSprite(3, 2);
  const ctx = new MockContext();
  drawRigFrame(ctx, sprite, { x: 3, y: 4 });
  assert.equal(ctx.draws.length, 1);
  assert.equal(ctx.lastDraw.x, 3);
  assert.equal(ctx.lastDraw.y, 4);
  assert.deepEqual(Array.from(ctx.lastDraw.image.data), Array.from(sprite.rgba));
  drawRigFrame(ctx, sprite, { flip: true });
  assert.equal(ctx.lastDraw.x, 0);
  assert.equal(ctx.lastDraw.y, 0);
  const flipped = ctx.lastDraw.image.data;
  for (let y = 0; y < sprite.height; y += 1) {
    for (let x = 0; x < sprite.width; x += 1) {
      const actual = (y * sprite.width + x) * 4;
      const expected = (y * sprite.width + (sprite.width - 1 - x)) * 4;
      assert.deepEqual(
        Array.from(flipped.subarray(actual, actual + 4)),
        Array.from(sprite.rgba.subarray(expected, expected + 4)),
        `pixel (${x}, ${y})`,
      );
    }
  }
});

test('RigController steps deterministically, pauses, stops and cleans up on callback errors', () => {
  const scheduler = new MockScheduler();
  const seen: { frame: RgbaSprite; state: RigRenderState }[] = [];
  const controller = new RigController({
    bundle: sideRig,
    scheduler,
    onFrame: (frame, state) => seen.push({ frame, state }),
  });
  assert.equal(controller.running, false);
  controller.start();
  assert.equal(controller.running, true);
  assert.equal(scheduler.requests, 1);
  scheduler.tick(0);
  assert.equal(seen.length, 1);
  assert.equal(seen[0]!.state.elapsedMs, 0);
  assert.equal(seen[0]!.state.frameIndex, 0);
  assert.equal(scheduler.pending.size, 1);
  scheduler.tick(220);
  assert.equal(seen[1]!.state.elapsedMs, 220);
  assert.equal(seen[1]!.state.frameIndex, 1);

  controller.setPaused(true);
  assert.equal(controller.paused, true);
  assert.equal(scheduler.pending.size, 0);
  assert.ok(scheduler.cancelled.length >= 1);
  controller.frame(440);
  assert.equal(seen.length, 2);

  controller.setPaused(false);
  assert.equal(scheduler.pending.size, 1);
  scheduler.tick(1000);
  assert.equal(seen[2]!.state.elapsedMs, 220);

  controller.stop();
  assert.equal(controller.running, false);
  assert.equal(scheduler.pending.size, 0);

  const manual: RigRenderState[] = [];
  const manualController = new RigController({
    bundle: sideRig,
    speed: 2,
    onFrame: (_frame, state) => manual.push(state),
  });
  manualController.frame(0);
  manualController.frame(100);
  assert.deepEqual(manual.map((state) => state.elapsedMs), [0, 200]);

  const throwing = new RigController({
    bundle: sideRig,
    scheduler,
    onFrame: () => {
      throw new Error('boom');
    },
  });
  throwing.start();
  assert.throws(() => scheduler.tick(0), /boom/);
  assert.equal(throwing.running, false);
  assert.equal(scheduler.pending.size, 0);
});

test('definePxsRig registers pxs-rig once with the expected observed attributes', () => {
  assert.equal(firstDefine, true);
  assert.equal(secondDefine, false);
  assert.equal(definePxsRig(), false);
  const constructor = registry.get('pxs-rig') as { observedAttributes?: readonly string[] };
  assert.deepEqual(constructor.observedAttributes, [
    'action',
    'direction',
    'outfit',
    'weapon',
    'hat',
    'main-hand',
    'off-hand',
    'float-weapon',
    'back',
    'palette',
    'scale',
    'flip',
    'paused',
    'show-vfx',
    'src',
    'vfx-src',
    'hair-mode',
    'carry-mode',
    'unified-outline',
  ]);
});

for (const [name, bundle] of [
  ['side_chibi_64_mvp', sideRig],
  ['cozy_48_pilot', cozyRig],
  ['studio_64_pilot', studioRig],
] as const) {
  test(`<pxs-rig> renders ${name} explicit raw and shipped rle bundles pixel-identically`, () => {
    raf.reset();
    const raw = mountRig(transcodeRigBundle(bundle, 'raw-b64/1'));
    raf.tick(0);
    const rawPixels = Uint8ClampedArray.from(raw.context.lastDraw.image.data);
    assert.equal(raw.context.lastDraw.x, 0);
    assert.equal(raw.context.lastDraw.y, 0);
    const expected = expectedPlayerFor(bundle);
    expected.step(0);
    const expectedFrame = expected.renderFrame();
    assert.equal(expectedFrame.width, bundle.cell);
    assert.equal(expectedFrame.height, bundle.cell);
    assert.deepEqual(Array.from(rawPixels), Array.from(expectedFrame.rgba));
    raw.element.disconnectedCallback();
    assert.equal(raf.pending.size, 0);

    raf.reset();
    const rle = mountRig(bundle);
    raf.tick(0);
    assert.deepEqual(Array.from(rle.context.lastDraw.image.data), Array.from(rawPixels));
    rle.element.disconnectedCallback();
  });
}

test('<pxs-rig> wires attributes to player state, clears nullable attributes and applies flip', () => {
  raf.reset();
  const { element, context } = mountRig(sideRigWithHat);
  const expected = expectedPlayerFor(sideRigWithHat);
  raf.tick(0);
  expected.step(0);
  assert.deepEqual(Array.from(context.lastDraw.image.data), Array.from(expected.renderFrame().rgba));

  const steps: [string, string | null, () => void][] = [
    ['direction', 'L', () => expected.setDirection('L')],
    ['outfit', 'mage_robe', () => expected.setOutfit('mage_robe')],
    ['weapon', 'iron_sword', () => expected.setWeapon('iron_sword')],
    ['hat', 'cozy_hat', () => expected.setHat('cozy_hat')],
    ['palette', 'frost', () => expected.setPalette('frost')],
    ['action', 'walk', () => expected.play('walk')],
    ['outfit', null, () => expected.setOutfit(null)],
    ['weapon', null, () => expected.setWeapon(null)],
    ['hat', null, () => expected.setHat(null)],
    ['palette', null, () => expected.setPalette('original')],
    ['direction', null, () => expected.setDirection('R')],
  ];
  for (const [name, value, apply] of steps) {
    if (value === null) element.removeAttribute(name);
    else element.setAttribute(name, value);
    apply();
    raf.tick(0);
    expected.step(0);
    assert.deepEqual(
      Array.from(context.lastDraw.image.data),
      Array.from(expected.renderFrame().rgba),
      `after ${name}=${String(value)}`,
    );
  }

  element.setAttribute('flip', '');
  raf.tick(0);
  expected.step(0);
  assert.deepEqual(
    Array.from(context.lastDraw.image.data),
    Array.from(flipHorizontally(expected.renderFrame()).rgba),
    'after flip',
  );
  element.removeAttribute('flip');
  raf.tick(0);
  expected.step(0);
  assert.deepEqual(Array.from(context.lastDraw.image.data), Array.from(expected.renderFrame().rgba));
  element.disconnectedCallback();
});

test('<pxs-rig> replays additive slot attributes before connect, updates them, clears on removal, and preserves legacy attributes', () => {
  raf.reset();
  const preConnect = mountRig(sideRigWithHat, {
    weapon: 'iron_sword',
    hat: 'cozy_hat',
    'main-hand': 'crystal_staff',
    'off-hand': 'silver_rapier',
    'float-weapon': 'spirit_grimoire',
    'back': 'mini_pack',
  });
  const expectedReplay = expectedPlayerFor(sideRigWithHat);
  expectedReplay.setWeapon('iron_sword');
  expectedReplay.setHat('cozy_hat');
  expectedReplay.setMainHand('crystal_staff');
  expectedReplay.setOffHand('silver_rapier');
  expectedReplay.setFloatWeapon('spirit_grimoire');
  expectedReplay.setBack('mini_pack');
  raf.tick(0);
  expectedReplay.step(0);
  assert.deepEqual(
    Array.from(preConnect.context.lastDraw.image.data),
    Array.from(expectedReplay.renderFrame().rgba),
    'pre-connect additive attributes replay after legacy weapon/hat and win on conflicts',
  );
  preConnect.element.disconnectedCallback();

  raf.reset();
  const legacyOnly = mountRig(sideRigWithHat, { weapon: 'iron_sword', hat: 'cozy_hat' });
  const expectedLegacy = expectedPlayerFor(sideRigWithHat);
  expectedLegacy.setWeapon('iron_sword');
  expectedLegacy.setHat('cozy_hat');
  raf.tick(0);
  expectedLegacy.step(0);
  assert.deepEqual(
    Array.from(legacyOnly.context.lastDraw.image.data),
    Array.from(expectedLegacy.renderFrame().rgba),
    'absent additive attributes preserve legacy weapon/hat replay',
  );
  legacyOnly.element.disconnectedCallback();

  raf.reset();
  const { element, context } = mountRig(sideRigWithHat);
  const expected = expectedPlayerFor(sideRigWithHat);
  raf.tick(0);
  expected.step(0);
  assert.deepEqual(Array.from(context.lastDraw.image.data), Array.from(expected.renderFrame().rgba));

  const steps: Array<[string, string | null, () => void]> = [
    ['main-hand', 'iron_sword', () => expected.setMainHand('iron_sword')],
    ['off-hand', 'silver_rapier', () => expected.setOffHand('silver_rapier')],
    ['float-weapon', 'spirit_grimoire', () => expected.setFloatWeapon('spirit_grimoire')],
    ['back', 'mini_pack', () => expected.setBack('mini_pack')],
    ['main-hand', null, () => expected.setMainHand(null)],
    ['off-hand', null, () => expected.setOffHand(null)],
    ['float-weapon', null, () => expected.setFloatWeapon(null)],
    ['back', null, () => expected.setBack(null)],
    ['weapon', 'iron_sword', () => expected.setWeapon('iron_sword')],
    ['hat', 'cozy_hat', () => expected.setHat('cozy_hat')],
    ['weapon', null, () => expected.setWeapon(null)],
    ['hat', null, () => expected.setHat(null)],
  ];
  for (const [name, value, apply] of steps) {
    if (value === null) element.removeAttribute(name);
    else element.setAttribute(name, value);
    apply();
    raf.tick(0);
    expected.step(0);
    assert.deepEqual(
      Array.from(context.lastDraw.image.data),
      Array.from(expected.renderFrame().rgba),
      `after ${name}=${String(value)}`,
    );
  }
  element.disconnectedCallback();
});

test('<pxs-rig> paused halts scheduling and disconnect stops it', () => {
  raf.reset();
  const { element, context } = mountRig(sideRig);
  raf.tick(0);
  assert.equal(context.draws.length, 1);
  assert.equal(raf.pending.size, 1);

  element.setAttribute('paused', 'true');
  assert.equal(raf.pending.size, 0);
  raf.tick(220);
  assert.equal(context.draws.length, 1);

  element.removeAttribute('paused');
  assert.equal(raf.pending.size, 1);
  raf.tick(440);
  assert.equal(context.draws.length, 2);

  element.disconnectedCallback();
  assert.equal(raf.pending.size, 0);
  raf.tick(660);
  assert.equal(context.draws.length, 2);
});

test('<pxs-rig> paused attribute changes render one immediate frame without extra rAF', () => {
  raf.reset();
  const { element, context } = mountRig(sideRigWithHat, { paused: 'true' });
  const expected = expectedPlayerFor(sideRigWithHat);
  assert.equal(context.draws.length, 1, 'paused mount renders one initial frame');
  assert.deepEqual(Array.from(context.lastDraw.image.data), Array.from(expected.renderFrame().rgba));
  assert.equal(raf.requests, 0);
  assert.equal(raf.pending.size, 0);

  const steps: [string, string, () => void][] = [
    ['outfit', 'mage_robe', () => expected.setOutfit('mage_robe')],
    ['palette', 'frost', () => expected.setPalette('frost')],
    ['action', 'walk', () => expected.play('walk')],
    ['main-hand', 'iron_sword', () => expected.setMainHand('iron_sword')],
  ];
  for (const [name, value, apply] of steps) {
    const drawsBefore: number = context.draws.length;
    element.setAttribute(name, value);
    apply();
    assert.equal(context.draws.length, drawsBefore + 1, `immediate draw after ${name}`);
    assert.deepEqual(
      Array.from(context.lastDraw.image.data),
      Array.from(expected.renderFrame().rgba),
      `pixels after ${name}`,
    );
    assert.equal(raf.requests, 0);
    assert.equal(raf.pending.size, 0);
  }

  const drawsBeforeFlip: number = context.draws.length;
  element.setAttribute('flip', '');
  assert.equal(context.draws.length, drawsBeforeFlip + 1);
  assert.deepEqual(
    Array.from(context.lastDraw.image.data),
    Array.from(flipHorizontally(expected.renderFrame()).rgba),
    'flipped pixels after flip',
  );
  assert.equal(raf.requests, 0);
  element.disconnectedCallback();

  raf.reset();
  const running = mountRig(sideRigWithHat);
  assert.equal(raf.requests, 1);
  running.element.setAttribute('outfit', 'mage_robe');
  assert.equal(running.context.draws.length, 0, 'pending rAF owns the next draw');
  assert.equal(raf.requests, 1, 'attribute change does not schedule another rAF');
  assert.equal(raf.pending.size, 1);
  raf.tick(0);
  assert.equal(running.context.draws.length, 1);
  running.element.disconnectedCallback();
});

test('<pxs-rig> vfxBank and show-vfx redraw paused frames and preserve legacy pixels', () => {
  raf.reset();
  const { element, context } = mountRig(bundleWithVfx(sideRig), { paused: 'true' });
  const legacyPixels = Uint8ClampedArray.from(context.lastDraw.image.data);
  assert.equal(context.draws.length, 1, 'paused mount renders one legacy frame');

  element.vfxBank = makeVfxBank(sideRig.cell);
  assert.equal(context.draws.length, 2, 'attaching a bank redraws immediately while paused');
  assert.deepEqual(Array.from(context.lastDraw.image.data.slice(0, 4)), [255, 32, 16, 255]);
  assert.equal(raf.requests, 0);
  assert.equal(raf.pending.size, 0);

  element.setAttribute('show-vfx', 'false');
  assert.equal(context.draws.length, 3, 'disabling VFX redraws immediately while paused');
  assert.deepEqual(Array.from(context.lastDraw.image.data), Array.from(legacyPixels));
  assert.equal(raf.requests, 0);

  element.removeAttribute('show-vfx');
  assert.equal(context.draws.length, 4, 'the default VFX-on state redraws immediately');
  assert.deepEqual(Array.from(context.lastDraw.image.data.slice(0, 4)), [255, 32, 16, 255]);
  assert.equal(raf.requests, 0);
  element.disconnectedCallback();
});

test('<pxs-rig> show-vfx removal restores a bundle default of false', () => {
  raf.reset();
  const bundle = bundleWithVfx(sideRig);
  bundle.showVfx = false;
  const { element, context } = mountRig(bundle, { paused: 'true' });
  const legacyPixels = Uint8ClampedArray.from(context.lastDraw.image.data);
  assert.equal(context.draws.length, 1, 'paused mount renders one legacy frame');

  element.vfxBank = makeVfxBank(sideRig.cell);
  assert.equal(context.draws.length, 2, 'attaching a bank redraws immediately while paused');
  assert.deepEqual(
    Array.from(context.lastDraw.image.data),
    Array.from(legacyPixels),
    'bundle showVfx: false keeps the attached VFX hidden',
  );

  element.setAttribute('show-vfx', 'true');
  assert.equal(context.draws.length, 3, 'enabling VFX redraws immediately while paused');
  assert.deepEqual(Array.from(context.lastDraw.image.data.slice(0, 4)), [255, 32, 16, 255]);

  element.removeAttribute('show-vfx');
  assert.equal(context.draws.length, 4, 'removing the attribute redraws immediately');
  assert.deepEqual(
    Array.from(context.lastDraw.image.data),
    Array.from(legacyPixels),
    'removing show-vfx restores the bundle default of false',
  );
  assert.equal(raf.requests, 0);
  element.disconnectedCallback();
});

test('<pxs-rig> sizes canvas from cell and scale and rejects invalid scale', () => {
  raf.reset();
  const { element, canvas } = mountRig(sideRig, { scale: '2' });
  assert.equal(canvas.width, sideRig.cell);
  assert.equal(canvas.height, sideRig.cell);
  assert.equal(canvas.style.width, `${sideRig.cell * 2}px`);
  assert.equal(canvas.style.height, `${sideRig.cell * 2}px`);
  assert.equal(canvas.style.imageRendering, 'pixelated');

  assert.throws(() => element.setAttribute('scale', '0'), RangeError);
  assert.throws(() => element.setAttribute('scale', '-1'), RangeError);
  assert.throws(() => element.setAttribute('scale', 'abc'), RangeError);
  element.setAttribute('scale', '3');
  assert.equal(canvas.style.width, `${sideRig.cell * 3}px`);
  element.removeAttribute('scale');
  assert.equal(canvas.style.width, `${sideRig.cell}px`);
  element.disconnectedCallback();
});

test('<pxs-rig> ignores unsupported slot attributes on mount and post-mount and applies them when supported', () => {
  raf.reset();
  const assertNoOpSlotAttr = (
    bundle: RigCharacterBundle,
    attr: string,
    sampleValue: string,
  ): void => {
    const baseline = expectedPlayerFor(bundle);
    baseline.step(0);
    const expectedPixels = Array.from(baseline.renderFrame().rgba);

    for (const attrValue of [sampleValue, '']) {
      const mounted = mountRig(bundle, { paused: 'true', [attr]: attrValue });
      assert.deepEqual(Array.from(mounted.context.lastDraw.image.data), expectedPixels, `mount ${bundle.id} ${attr}=${attrValue}`);
      mounted.element.disconnectedCallback();
    }

    const postMount = mountRig(bundle, { paused: 'true' });
    postMount.element.setAttribute(attr, sampleValue);
    postMount.element.setAttribute(attr, '');
    postMount.element.removeAttribute(attr);
    assert.deepEqual(Array.from(postMount.context.lastDraw.image.data), expectedPixels, `post-mount ${bundle.id} ${attr}`);
    postMount.element.disconnectedCallback();
  };

  for (const [attr, sampleValue] of [
    ['weapon', 'iron_sword'],
    ['main-hand', 'iron_sword'],
    ['off-hand', 'twin_dagger'],
    ['float-weapon', 'spirit_grimoire'],
  ] as const) {
    assertNoOpSlotAttr(cozyRig, attr, sampleValue);
  }

  for (const [attr, sampleValue] of [
    ['main-hand', 'iron_sword'],
    ['off-hand', 'twin_dagger'],
  ] as const) {
    assertNoOpSlotAttr(studioRig, attr, sampleValue);
  }

  const slotlessCozyRig = structuredClone(cozyRig);
  slotlessCozyRig.slotSchema = {
    ...cozyRig.slotSchema!,
    equipmentSlots: cozyRig.slotSchema!.equipmentSlots.filter(
      (slot) => slot.id !== 'headgear' && slot.id !== 'back',
    ),
  };
  assertNoOpSlotAttr(slotlessCozyRig, 'hat', 'cozy_hat');
  assertNoOpSlotAttr(slotlessCozyRig, 'back', 'mini_pack');

  const supported = mountRig(sideRigWithHat, {
    paused: 'true',
    weapon: 'iron_sword',
    hat: 'cozy_hat',
  });
  const expectedEquipped = expectedPlayerFor(sideRigWithHat);
  expectedEquipped.setWeapon('iron_sword');
  expectedEquipped.setHat('cozy_hat');
  expectedEquipped.step(0);
  assert.deepEqual(Array.from(supported.context.lastDraw.image.data), Array.from(expectedEquipped.renderFrame().rgba));
  supported.element.removeAttribute('weapon');
  supported.element.removeAttribute('hat');
  expectedEquipped.setWeapon(null);
  expectedEquipped.setHat(null);
  expectedEquipped.step(0);
  assert.deepEqual(Array.from(supported.context.lastDraw.image.data), Array.from(expectedEquipped.renderFrame().rgba));
  supported.element.disconnectedCallback();

  const supportedSlots = mountRig(sideRigWithHat, {
    paused: 'true',
    'main-hand': 'iron_sword',
    'off-hand': 'twin_dagger',
    'float-weapon': 'spirit_grimoire',
    back: 'mini_pack',
  });
  const expectedSlots = expectedPlayerFor(sideRigWithHat);
  expectedSlots.setMainHand('iron_sword');
  expectedSlots.setOffHand('twin_dagger');
  expectedSlots.setFloatWeapon('spirit_grimoire');
  expectedSlots.setBack('mini_pack');
  expectedSlots.step(0);
  assert.deepEqual(Array.from(supportedSlots.context.lastDraw.image.data), Array.from(expectedSlots.renderFrame().rgba));
  for (const attr of ['main-hand', 'off-hand', 'float-weapon', 'back'] as const) {
    supportedSlots.element.removeAttribute(attr);
  }
  expectedSlots.setMainHand(null);
  expectedSlots.setOffHand(null);
  expectedSlots.setFloatWeapon(null);
  expectedSlots.setBack(null);
  expectedSlots.step(0);
  assert.deepEqual(Array.from(supportedSlots.context.lastDraw.image.data), Array.from(expectedSlots.renderFrame().rgba));
  supportedSlots.element.disconnectedCallback();
});
