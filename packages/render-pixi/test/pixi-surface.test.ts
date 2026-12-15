import test from 'node:test';
import assert from 'node:assert/strict';

import type { PixelFrame } from '@pxs-gen/pixel';
import { createPixiCanvasSurface, type PixiModule } from '../src/index.ts';

class FakeSource {
  static instances: FakeSource[] = [];
  readonly updates: Uint8ClampedArray[] = [];
  scaleMode: 'linear' | 'nearest' = 'linear';
  destroyCalls = 0;

  readonly options: { resource: Uint8ClampedArray; width: number; height: number };

  constructor(options: { resource: Uint8ClampedArray; width: number; height: number }) {
    this.options = options;
    FakeSource.instances.push(this);
  }

  get resource(): Uint8ClampedArray { return this.options.resource; }
  update(): void { this.updates.push(this.resource.slice()); }
  destroy(): void { this.destroyCalls += 1; }
}

class FakeTexture {
  static instances: FakeTexture[] = [];
  destroyCalls = 0;

  readonly options: { source: FakeSource };

  constructor(options: { source: FakeSource }) {
    this.options = options;
    FakeTexture.instances.push(this);
  }
  get source(): FakeSource { return this.options.source; }
  destroy(): void { this.destroyCalls += 1; }
}

class FakeSprite {
  static instances: FakeSprite[] = [];
  readonly destroyOptions: unknown[] = [];
  width = 0;
  height = 0;
  anchor = { set(_x: number, _y: number): void {} };

  readonly texture: FakeTexture;

  constructor(texture: FakeTexture) {
    this.texture = texture;
    FakeSprite.instances.push(this);
  }
  destroy(options?: unknown): void { this.destroyOptions.push(options); }
}

class FakeApplication {
  static instances: FakeApplication[] = [];
  readonly initOptions: Record<string, unknown>[] = [];
  readonly renders: unknown[] = [];
  readonly resizes: Array<[number, number]> = [];
  readonly destroyOptions: unknown[][] = [];
  stage = { addChild(_child: unknown): void {} };

  constructor() { FakeApplication.instances.push(this); }

  async init(options: Record<string, unknown>): Promise<void> { this.initOptions.push(options); }
  renderer = {
    render: (stage: unknown): void => { this.renders.push(stage); },
    resize: (width: number, height: number): void => { this.resizes.push([width, height]); },
  };
  destroy(...options: unknown[]): void { this.destroyOptions.push(options); }
}

function fakeModule(): PixiModule {
  FakeSource.instances = [];
  FakeTexture.instances = [];
  FakeSprite.instances = [];
  FakeApplication.instances = [];
  return {
    Application: FakeApplication,
    BufferImageSource: FakeSource,
    Texture: FakeTexture,
    Sprite: FakeSprite,
  } as unknown as PixiModule;
}

function frame(width: number, height: number, byte: number): PixelFrame {
  return { width, height, durationMs: 100, rgba: new Uint8ClampedArray(width * height * 4).fill(byte) } as PixelFrame;
}

test('canvas is required before the Pixi module resolves', async () => {
  for (const canvas of [undefined, null, 'canvas']) {
    await assert.rejects(
      createPixiCanvasSurface({ canvas } as unknown as Parameters<typeof createPixiCanvasSurface>[0]),
      { name: 'TypeError', message: 'canvas is required' },
    );
  }
  assert.equal(FakeApplication.instances.length, 0);
});

test('same-size uploads reuse the scene and resize uploads rebuild it', async () => {
  const pixi = fakeModule();
  const canvas = { width: 2, height: 1 };
  const surface = await createPixiCanvasSurface({ canvas, pixi });
  const app = FakeApplication.instances[0];
  assert.deepEqual(app.initOptions, [{ canvas, antialias: false, autoStart: false, width: 2, height: 1 }]);
  assert.equal(FakeSource.instances.length, 1);
  assert.equal(FakeTexture.instances.length, 1);
  assert.equal(FakeSprite.instances.length, 1);

  const first = frame(2, 1, 7);
  const second = frame(2, 1, 9);
  surface.upload(first);
  surface.upload(second);

  assert.deepEqual(FakeSource.instances[0].resource, second.rgba);
  assert.deepEqual(FakeSource.instances[0].updates, [first.rgba, second.rgba]);
  assert.equal(FakeTexture.instances[0].source.scaleMode, 'nearest');
  assert.equal(FakeSprite.instances[0].width, 2);
  assert.equal(FakeSprite.instances[0].height, 1);
  assert.equal(app.renders.length, 2);
  assert.deepEqual(app.renders, [app.stage, app.stage]);
  assert.deepEqual(app.resizes, []);
  assert.equal(FakeSource.instances.length, 1);
  assert.equal(FakeTexture.instances.length, 1);
  assert.equal(FakeSprite.instances.length, 1);

  surface.upload(frame(3, 2, 11));

  assert.equal(FakeSource.instances.length, 2);
  assert.equal(FakeTexture.instances.length, 2);
  assert.equal(FakeSprite.instances.length, 2);
  assert.deepEqual(FakeSource.instances[1].resource, frame(3, 2, 11).rgba);
  assert.deepEqual(FakeSource.instances[1].updates, [frame(3, 2, 11).rgba]);
  assert.equal(FakeTexture.instances[1].source.scaleMode, 'nearest');
  assert.deepEqual(app.resizes, [[3, 2]]);
  assert.equal(app.renders.length, 3);
  assert.equal(FakeSprite.instances[1].width, 3);
  assert.equal(FakeSprite.instances[1].height, 2);
  surface.destroy();
});

test('destroy is idempotent and upload after destroy is a no-op', async () => {
  const surface = await createPixiCanvasSurface({ canvas: { width: 1, height: 1 }, pixi: fakeModule() });
  const app = FakeApplication.instances[0];
  const sprite = FakeSprite.instances[0];

  surface.destroy();
  surface.destroy();
  surface.upload(frame(1, 1, 3));

  assert.deepEqual(sprite.destroyOptions, [{ texture: true, textureSource: true }]);
  assert.deepEqual(app.destroyOptions, [[{ removeView: false }, { children: true, texture: true, textureSource: true }]]);
  assert.equal(app.renders.length, 0);
});

test('antialias option is forwarded to initialization', async () => {
  await createPixiCanvasSurface({ canvas: { width: 1, height: 1 }, pixi: fakeModule(), antialias: true });
  assert.equal(FakeApplication.instances[0].initOptions[0].antialias, true);
});
