import type { CharacterBundle, DirectionId } from '@pxs-gen/protocol';
import { LiveCharacterBank } from '@pxs-gen/pixel';
import type { CompiledCharacterBank } from '@pxs-gen/pixel';
import { Runtime } from '@pxs-gen/runtime';
import type { RuntimeSample } from '@pxs-gen/runtime';
import { CharacterController } from './controller.ts';
import { drawFrame } from './renderer.ts';
import type { PixelDrawingContext } from './renderer.ts';

export function definePxsCharacter(): boolean {
  type StyleLike = { width: string; height: string; imageRendering: string };
  type CanvasLike = {
    width: number;
    height: number;
    style: StyleLike;
    getContext(contextId: '2d'): PixelDrawingContext | null;
  };
  type ElementBase = {
    appendChild(child: CanvasLike): unknown;
    getAttribute(name: string): string | null;
  };
  interface DomGlobals {
    HTMLElement: new () => ElementBase;
    customElements: { get(name: string): unknown; define(name: string, constructor: unknown): void };
    document: { createElement(tagName: 'canvas'): CanvasLike };
  }

  const dom = globalThis as unknown as DomGlobals;
  if (dom.customElements.get('pxs-character') !== undefined) return false;
  const Base = dom.HTMLElement;

  class PxsCharacterElement extends Base {
    static readonly observedAttributes = ['action', 'facing', 'scale'];

    private readonly canvas = dom.document.createElement('canvas');
    private context: PixelDrawingContext | null = null;
    private characterBundle: CharacterBundle | null = null;
    private runtime: Runtime | null = null;
    private controller: CharacterController | null = null;
    private isConnected = false;
    private scale = 1;

    constructor() {
      super();
      this.canvas.style.imageRendering = 'pixelated';
      this.appendChild(this.canvas);
    }

    get bundle(): CharacterBundle | null {
      return this.characterBundle;
    }

    set bundle(value: CharacterBundle | null) {
      if (this.characterBundle === value) {
        if (value && this.isConnected) {
          this.ensureController();
          this.controller?.start();
        }
        return;
      }
      this.releaseController(true);
      this.characterBundle = value;
      if (!value || !this.isConnected) return;
      this.ensureController();
      this.controller?.start();
    }

    connectedCallback(): void {
      this.isConnected = true;
      if (!this.characterBundle) return;
      this.ensureController();
      this.controller?.start();
    }

    disconnectedCallback(): void {
      this.isConnected = false;
      this.controller?.stop();
    }

    attributeChangedCallback(name: string, _oldValue: string | null, value: string | null): void {
      if (name === 'scale') {
        const parsed = value === null || value === '' ? 1 : Number(value);
        if (Number.isFinite(parsed) && parsed > 0) {
          this.scale = parsed;
          this.applyScale();
        }
        return;
      }
      if (!value || !this.runtime) return;
      if (name === 'action') this.runtime.request({ kind: 'action', action: value });
      else if (name === 'facing') this.runtime.request({ kind: 'facing', direction: value as DirectionId });
    }

    private releaseController(clearCanvas: boolean): void {
      this.controller?.stop();
      this.controller = null;
      this.runtime = null;
      if (clearCanvas) {
        this.context?.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.context = null;
      }
    }

    private ensureController(): void {
      if (this.controller || !this.characterBundle) return;
      const bundle = this.characterBundle;
      const runtime = new Runtime({ bundle, seed: 0, fixedDtMs: 16 });
      const bank: CompiledCharacterBank = new LiveCharacterBank(bundle, { maxEntries: 1 });
      const context = this.canvas.getContext('2d');
      this.runtime = runtime;
      this.context = context;
      const action = this.getAttribute('action');
      if (action) runtime.request({ kind: 'action', action });
      const facing = this.getAttribute('facing');
      if (facing) runtime.request({ kind: 'facing', direction: facing as DirectionId });
      this.attributeChangedCallback('scale', null, this.getAttribute('scale'));
      const onFrame = (sample: RuntimeSample | null, frame: Parameters<typeof drawFrame>[1] | null): void => {
        void sample;
        if (this.controller !== controller || this.context !== context) return;
        if (!context) return;
        if (!frame) {
          context.clearRect(0, 0, this.canvas.width, this.canvas.height);
          return;
        }
        if (this.canvas.width !== frame.width) this.canvas.width = frame.width;
        if (this.canvas.height !== frame.height) this.canvas.height = frame.height;
        this.applyScale();
        drawFrame(context, frame);
      };
      const controller = new CharacterController({ runtime, bank, onFrame });
      this.controller = controller;
    }

    private applyScale(): void {
      if (this.canvas.width <= 0 || this.canvas.height <= 0) return;
      this.canvas.style.width = String(this.canvas.width * this.scale) + 'px';
      this.canvas.style.height = String(this.canvas.height * this.scale) + 'px';
    }
  }

  dom.customElements.define('pxs-character', PxsCharacterElement);
  return true;
}
