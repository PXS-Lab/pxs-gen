import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { createRigPlayer } from '@pxs-gen/runtime';
import type {
  RigCharacterBundle,
  RigPlayerOptions,
  RigRenderState,
  RgbaSprite,
  VfxBank,
} from '@pxs-gen/runtime';
import * as canvas2d from '../src/index.ts';
import type { FrameScheduler, MountedRig, MountRigOptions } from '../src/index.ts';

type MountRig = (canvas: MockCanvas, bundle: RigCharacterBundle, options?: MountRigOptions) => MountedRig;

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

function requireMountRig(): MountRig {
  const exported = (canvas2d as unknown as Record<string, unknown>).mountRig;
  assert.equal(typeof exported, 'function', 'render-canvas2d barrel must export mountRig()');
  return exported as MountRig;
}

const sideRig = JSON.parse(
  readFileSync(new URL('../../workspace/rigs/side_chibi_64_mvp/rig.json', import.meta.url), 'utf8'),
) as RigCharacterBundle;
const legacySideRig = (() => {
  const next = structuredClone(sideRig);
  delete next.slotSchema;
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
  };
  return next;
})();
const workspaceVfxBank = JSON.parse(
  readFileSync(new URL('../../workspace/vfx/vfx-bank.json', import.meta.url), 'utf8'),
) as VfxBank;

function withVfxRef(bundle: RigCharacterBundle, actionId: string): RigCharacterBundle {
  const next = structuredClone(bundle);
  const action = next.actions[actionId]!;
  action.taxonomy = {
    ...action.taxonomy,
    category: action.taxonomy?.category ?? 'social',
    vfxRefs: [
      {
        vfxId: 'vfx_slash_arc',
        layer: 'front',
        triggerFrame: 0,
        anchor: { x: next.cell / 2, y: next.cell / 2 },
      },
    ],
  } as typeof action.taxonomy;
  return next;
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

test('mountRig sizes, scales, flips, renders a paused initial frame and tears down synchronously', () => {
  const mountRig = requireMountRig();
  const scheduler = new MockScheduler();
  const canvas = new MockCanvas();

  const mounted = mountRig(canvas, sideRig, { paused: true, scale: 2, flip: true, scheduler });
  assert.equal(typeof mounted.player, 'object');
  assert.equal(typeof mounted.controller, 'object');
  assert.equal(typeof mounted.setScale, 'function');
  assert.equal(typeof mounted.setFlip, 'function');
  assert.equal(typeof mounted.destroy, 'function');
  assert.equal(mounted.player, mounted.controller.player, 'mounted player is the controller player');

  assert.equal(canvas.width, sideRig.cell);
  assert.equal(canvas.height, sideRig.cell);
  assert.equal(canvas.style.width, `${sideRig.cell * 2}px`);
  assert.equal(canvas.style.height, `${sideRig.cell * 2}px`);
  assert.equal(canvas.style.imageRendering, 'pixelated');
  assert.equal(mounted.controller.paused, true);
  assert.equal(scheduler.requests, 0, 'paused mount must not schedule frames');
  assert.equal(scheduler.pending.size, 0);

  const expected = createRigPlayer(sideRig).renderFrame();
  assert.equal(canvas.context.draws.length, 1, 'paused mount renders one initial frame');
  assert.equal(canvas.context.lastDraw.x, 0);
  assert.equal(canvas.context.lastDraw.y, 0);
  assert.deepEqual(
    Array.from(canvas.context.lastDraw.image.data),
    Array.from(flipHorizontally(expected).rgba),
  );

  mounted.setScale(3);
  assert.equal(canvas.style.width, `${sideRig.cell * 3}px`);
  assert.equal(canvas.style.height, `${sideRig.cell * 3}px`);
  assert.equal(canvas.width, sideRig.cell);

  const drawsBeforeFlip = canvas.context.draws.length;
  mounted.setFlip(false);
  assert.equal(canvas.context.draws.length, drawsBeforeFlip + 1, 'paused flip redraws immediately');
  assert.deepEqual(
    Array.from(canvas.context.lastDraw.image.data),
    Array.from(expected.rgba),
  );
  assert.equal(scheduler.requests, 0);

  mounted.destroy();
  assert.equal(mounted.controller.running, false);
  assert.equal(scheduler.pending.size, 0);
  const drawsAfterDestroy = canvas.context.draws.length;
  scheduler.tick(220);
  assert.equal(canvas.context.draws.length, drawsAfterDestroy);
});

test('mountRig applies initial action, direction, loadout, speed, vfxBank and showVfx options', () => {
  const mountRig = requireMountRig();
  const scheduler = new MockScheduler();
  const canvas = new MockCanvas();
  const seen: { frame: RgbaSprite; state: RigRenderState }[] = [];
  const bundle = withVfxRef(legacySideRig, 'walk');
  const playerOptions: RigPlayerOptions = {
    action: 'walk',
    direction: 'L',
    loadout: { hand_R: 'iron_sword', weapon_float: 'spirit_grimoire' },
    speed: 2,
    vfxBank: workspaceVfxBank,
    showVfx: true,
  };
  const options: MountRigOptions = {
    ...playerOptions,
    scheduler,
    onFrame: (frame, state) => seen.push({ frame, state }),
  };
  const mounted = mountRig(canvas, bundle, options);
  assert.equal(mounted.player.getSlots().hand_R, 'iron_sword');
  assert.equal(mounted.player.getSlots().weapon_float, 'spirit_grimoire');

  scheduler.tick(0);
  scheduler.tick(100);
  assert.equal(seen.length, 2);
  assert.equal(seen[1]!.state.elapsedMs, 200, 'speed option scales elapsed time');
  const expected = createRigPlayer(bundle, playerOptions);
  expected.step(0);
  expected.step(100);
  assert.deepEqual(Array.from(seen[1]!.frame.rgba), Array.from(expected.renderFrame().rgba));

  const withoutVfx = createRigPlayer(bundle, { ...playerOptions, showVfx: false });
  withoutVfx.step(0);
  withoutVfx.step(100);
  assert.notDeepEqual(
    Array.from(seen[1]!.frame.rgba),
    Array.from(withoutVfx.renderFrame().rgba),
    'showVfx: true renders VFX from the forwarded vfxBank',
  );

  const pausedCanvas = new MockCanvas();
  const paused = mountRig(pausedCanvas, bundle, { ...options, showVfx: false, paused: true });
  const pausedExpected = createRigPlayer(bundle, { ...playerOptions, showVfx: false });
  assert.deepEqual(
    Array.from(pausedCanvas.context.lastDraw.image.data),
    Array.from(pausedExpected.renderFrame().rgba),
    'showVfx: false suppresses VFX from the forwarded vfxBank',
  );
  mounted.destroy();
  paused.destroy();
});

test('mountRig starts the scheduler, forwards onFrame, applies flip on frames and stops on destroy', () => {
  const mountRig = requireMountRig();
  const scheduler = new MockScheduler();
  const canvas = new MockCanvas();
  const seen: { frame: RgbaSprite; state: RigRenderState }[] = [];

  const mounted = mountRig(canvas, sideRig, {
    scheduler,
    onFrame: (frame, state) => seen.push({ frame, state }),
  });

  assert.equal(mounted.controller.running, true);
  assert.equal(mounted.controller.paused, false);
  assert.equal(scheduler.requests, 1);
  assert.equal(scheduler.pending.size, 1);
  assert.equal(seen.length, 0, 'first frame is delivered by the scheduled callback');

  scheduler.tick(0);
  assert.equal(seen.length, 1);
  assert.equal(seen[0]!.state.elapsedMs, 0);
  assert.equal(seen[0]!.state.frameIndex, 0);
  assert.equal(canvas.context.lastDraw.image.data.length, seen[0]!.frame.rgba.length);
  assert.equal(canvas.context.lastDraw.x, 0);
  assert.equal(canvas.context.lastDraw.y, 0);
  assert.deepEqual(
    Array.from(canvas.context.lastDraw.image.data),
    Array.from(seen[0]!.frame.rgba),
  );

  scheduler.tick(220);
  assert.equal(seen.length, 2);
  assert.equal(seen[1]!.state.elapsedMs, 220);
  assert.equal(seen[1]!.state.frameIndex, 1);
  assert.deepEqual(
    Array.from(canvas.context.lastDraw.image.data),
    Array.from(seen[1]!.frame.rgba),
  );

  mounted.setFlip(true);
  assert.equal(canvas.style.imageRendering, 'pixelated');
  scheduler.tick(440);
  assert.equal(seen.length, 3);
  assert.deepEqual(
    Array.from(canvas.context.lastDraw.image.data),
    Array.from(flipHorizontally(seen[2]!.frame).rgba),
  );

  mounted.setScale(4);
  assert.equal(canvas.style.width, `${sideRig.cell * 4}px`);
  assert.equal(canvas.style.height, `${sideRig.cell * 4}px`);

  const drawsBeforeDestroy = canvas.context.draws.length;
  mounted.destroy();
  assert.equal(mounted.controller.running, false);
  assert.equal(scheduler.pending.size, 0);
  scheduler.tick(660);
  assert.equal(seen.length, 3, 'destroyed mount stops delivering frames');
  assert.equal(canvas.context.draws.length, drawsBeforeDestroy);
});
