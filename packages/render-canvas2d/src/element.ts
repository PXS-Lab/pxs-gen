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

    private canvas: CanvasLike | null = null;
    private context: PixelDrawingContext | null = null;
    private characterBundle: CharacterBundle | null = null;
    private runtime: Runtime | null = null;
    private controller: CharacterController | null = null;
    private connected = false;
    private scale = 1;
    private appliedWidth = '';
    private appliedHeight = '';

    constructor() {
      super();
    }

    get bundle(): CharacterBundle | null {
      return this.characterBundle;
    }

    set bundle(value: CharacterBundle | null) {
      if (this.characterBundle === value) {
        if (value && this.connected) {
          this.ensureController();
          this.controller?.start();
        }
        return;
      }
      this.releaseController();
      this.characterBundle = value;
      if (!value || !this.connected) return;
      this.ensureController();
      this.controller?.start();
    }

    connectedCallback(): void {
      this.connected = true;
      this.ensureCanvas();
      if (!this.characterBundle) return;
      this.ensureController();
      this.controller?.start();
    }

    disconnectedCallback(): void {
      this.connected = false;
      this.controller?.stop();
    }

    attributeChangedCallback(name: string, _oldValue: string | null, value: string | null): void {
      if (name === 'scale') {
        const parsed = value === null || value === '' ? 1 : Number(value);
        if (!Number.isFinite(parsed) || parsed <= 0) {
          throw new RangeError(`scale must be a positive finite number, got "${String(value)}"`);
        }
        this.scale = parsed;
        this.applyScale();
        return;
      }
      if (!value || !this.runtime) return;
      if (name === 'action') this.runtime.request({ kind: 'action', action: value });
      else if (name === 'facing') this.runtime.request({ kind: 'facing', direction: value as DirectionId });
    }

    private releaseController(): void {
      this.controller?.stop();
      this.controller = null;
      this.runtime = null;
      if (this.context && this.canvas) {
        this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
      }
      this.context = null;
    }

    private ensureCanvas(): CanvasLike {
      if (!this.canvas) {
        const canvas = dom.document.createElement('canvas');
        canvas.style.imageRendering = 'pixelated';
        this.appendChild(canvas);
        this.canvas = canvas;
      }
      return this.canvas;
    }

    private ensureController(): void {
      if (this.controller || !this.characterBundle) return;
      const bundle = this.characterBundle;
      const runtime = new Runtime({ bundle, seed: 0, fixedDtMs: 16 });
      const bank: CompiledCharacterBank = new LiveCharacterBank(bundle, { maxEntries: 1 });
      const canvas = this.ensureCanvas();
      const context = canvas.getContext('2d');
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
          context.clearRect(0, 0, canvas.width, canvas.height);
          return;
        }
        if (canvas.width !== frame.width) canvas.width = frame.width;
        if (canvas.height !== frame.height) canvas.height = frame.height;
        this.applyScale();
        drawFrame(context, frame);
      };
      const controller = new CharacterController({ runtime, bank, onFrame });
      this.controller = controller;
    }

    private applyScale(): void {
      const canvas = this.canvas;
      if (!canvas || canvas.width <= 0 || canvas.height <= 0) return;
      const width = String(canvas.width * this.scale) + 'px';
      const height = String(canvas.height * this.scale) + 'px';
      if (width !== this.appliedWidth) {
        this.appliedWidth = width;
        canvas.style.width = width;
      }
      if (height !== this.appliedHeight) {
        this.appliedHeight = height;
        canvas.style.height = height;
      }
    }
  }

  dom.customElements.define('pxs-character', PxsCharacterElement);
  return true;
}
