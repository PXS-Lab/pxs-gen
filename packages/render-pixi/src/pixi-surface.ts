import type { PixelFrame } from '@pxs-gen/pixel';

import type { PixiTextureSurface } from './adapter.ts';

export interface PixiModule {
  Application: new () => {
    init(options: Record<string, unknown>): Promise<void>;
    stage: { addChild(child: unknown): void };
    renderer: { render(stage: unknown): void; resize(width: number, height: number): void };
    destroy(rendererOptions?: unknown, stageOptions?: unknown): void;
  };
  Sprite: new (texture: unknown) => {
    texture: unknown;
    width: number;
    height: number;
    anchor: { set(x: number, y: number): void };
    destroy(options?: { texture?: boolean; textureSource?: boolean }): void;
  };
  Texture: new (options: { source: unknown }) => {
    source: { scaleMode: 'linear' | 'nearest'; resource: Uint8ClampedArray; update(): void };
    destroy(destroyOptions?: boolean | { texture?: boolean; textureSource?: boolean }): void;
  };
  BufferImageSource: new (options: { resource: Uint8ClampedArray; width: number; height: number }) => {
    resource: Uint8ClampedArray;
    update(): void;
  };
}

export interface CreatePixiSurfaceOptions {
  canvas: { width: number; height: number };
  pixi?: PixiModule;
  antialias?: boolean;
}

export async function createPixiCanvasSurface(options: CreatePixiSurfaceOptions): Promise<PixiTextureSurface> {
  const canvas = options.canvas;
  if (canvas === null || typeof canvas !== 'object') throw new TypeError('canvas is required');

  // Static loading would make SSR imports evaluate the browser-only renderer.
  const pixi = options.pixi ?? await import('pixi.js') as unknown as PixiModule;
  const application = new pixi.Application();
  await application.init({
    // The injected surface accepts a structural canvas; Pixi receives its DOM canvas in browsers.
    canvas: canvas as unknown as Record<string, unknown>,
    antialias: options.antialias ?? false,
    autoStart: false,
    width: canvas.width,
    height: canvas.height,
  });

  let source: InstanceType<PixiModule['BufferImageSource']>;
  let texture: InstanceType<PixiModule['Texture']>;
  let sprite: InstanceType<PixiModule['Sprite']>;
  let width = canvas.width;
  let height = canvas.height;
  let destroyed = false;

  function build(): void {
    source = new pixi.BufferImageSource({
      resource: new Uint8ClampedArray(width * height * 4),
      width,
      height,
    });
    texture = new pixi.Texture({ source });
    texture.source.scaleMode = 'nearest';
    sprite = new pixi.Sprite(texture);
    sprite.anchor.set(0, 0);
    application.stage.addChild(sprite);
  }

  build();

  return {
    upload(frame: PixelFrame): void {
      if (destroyed) return;
      if (frame.width !== width || frame.height !== height) {
        sprite.destroy({ texture: true, textureSource: true });
        width = frame.width;
        height = frame.height;
        build();
        application.renderer.resize(width, height);
        source.resource.set(frame.rgba);
        source.update();
      } else {
        source.resource.set(frame.rgba);
        source.update();
      }
      sprite.width = frame.width;
      sprite.height = frame.height;
      application.renderer.render(application.stage);
    },
    destroy(): void {
      if (destroyed) return;
      destroyed = true;
      sprite.destroy({ texture: true, textureSource: true });
      application.destroy({ removeView: false }, { children: true, texture: true, textureSource: true });
    },
  };
}
