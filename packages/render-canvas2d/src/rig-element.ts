import { createRigPlayer } from '@pxs-gen/runtime';
import type { RigCharacterBundle, RigPlayer, RigRenderState, RgbaSprite, VfxBank } from '@pxs-gen/runtime';
import { drawRigFrame, RigController } from './rig-renderer.ts';
import type { PixelDrawingContext } from './renderer.ts';

const PXS_RIG_ATTRIBUTES = [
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
] as const;

const PXS_RIG_PLAYER_ATTRIBUTES = ['action', 'direction', 'outfit', 'weapon', 'hat', 'main-hand', 'off-hand', 'float-weapon', 'back', 'palette'] as const;

/** Additive slot attributes are skipped during replay when absent so legacy weapon/hat survive. */
const PXS_RIG_SLOT_ATTRIBUTES: Readonly<Record<string, true>> = {
  'main-hand': true,
  'off-hand': true,
  'float-weapon': true,
  back: true,
};

export function definePxsRig(): boolean {
  type StyleLike = {
    width: string;
    height: string;
    imageRendering: string;
  };
  type CanvasLike = {
    width: number;
    height: number;
    style: StyleLike;
    getContext(contextId: '2d'): PixelDrawingContext | null;
  };
  type ElementBase = {
    appendChild(child: CanvasLike): unknown;
    getAttribute(name: string): string | null;
    setAttribute(name: string, value: string): void;
  };
  interface DomGlobals {
    HTMLElement: new () => ElementBase;
    customElements: { get(name: string): unknown; define(name: string, constructor: unknown): void };
    document: { createElement(tagName: 'canvas'): CanvasLike };
  }

  const dom = globalThis as unknown as DomGlobals;
  if (dom.customElements.get('pxs-rig') !== undefined) return false;
  const Base = dom.HTMLElement;

  class PxsRigElement extends Base {
    static readonly observedAttributes = PXS_RIG_ATTRIBUTES;

    private canvas: CanvasLike | null = null;
    private context: PixelDrawingContext | null = null;
    private rigValue: RigCharacterBundle | null = null;
    private vfxBankValue: VfxBank | null = null;
    private showVfxValue: boolean | undefined;
    private controller: RigController | null = null;
    private connected = false;
    private scale = 1;
    private flip = false;
    private paused = false;
    private appliedWidth = '';
    private appliedHeight = '';
    private drawCurrentFrame: (() => void) | null = null;

    constructor() {
      super();
    }

    get rig(): RigCharacterBundle | null {
      return this.rigValue;
    }

    set rig(value: RigCharacterBundle | null) {
      if (this.rigValue === value) {
        if (value && this.connected) this.startController();
        return;
      }
      this.releaseController();
      this.rigValue = value;
      if (!value || !this.connected) return;
      this.startController();
    }

    get frame(): RgbaSprite | null {
      return this.controller?.player.renderFrame() ?? null;
    }

    get vfxBank(): VfxBank | null {
      return this.vfxBankValue;
    }

    set vfxBank(value: VfxBank | null) {
      if (this.vfxBankValue === value) return;
      this.vfxBankValue = value;
      this.controller?.player.setVfxBank(value ?? undefined);
      this.renderPausedFrame();
    }

    get showVfx(): boolean {
      return this.showVfxValue ?? this.rigValue?.showVfx ?? true;
    }

    set showVfx(value: boolean) {
      this.setAttribute('show-vfx', value ? 'true' : 'false');
    }

    connectedCallback(): void {
      this.connected = true;
      this.ensureCanvas();
      if (!this.rigValue) return;
      this.startController();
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
      if (name === 'flip') {
        this.flip = value !== null && value !== 'false' && value !== '0';
        this.renderPausedFrame();
        return;
      }
      if (name === 'paused') {
        this.paused = value !== null && value !== 'false' && value !== '0';
        this.controller?.setPaused(this.paused);
        return;
      }
      if (name === 'show-vfx') {
        this.showVfxValue = value === null ? undefined : value !== 'false' && value !== '0';
        this.controller?.player.setShowVfx(this.showVfx);
        this.renderPausedFrame();
        return;
      }
      if (!this.controller) return;
      this.applyAttribute(this.controller.player, name, value);
      this.renderPausedFrame();
    }

    private applyAttribute(player: RigPlayer, name: string, value: string | null): void {
      const present = value !== null && value !== '' ? value : null;
      switch (name) {
        case 'action':
          if (present) player.play(present);
          return;
        case 'direction':
          player.setDirection(present ?? this.defaultDirection());
          return;
        case 'outfit':
          player.setOutfit(present);
          return;
        case 'weapon':
          player.setWeapon(present);
          return;
        case 'hat':
          player.setHat(present);
          return;
        case 'main-hand':
          player.setMainHand(present);
          return;
        case 'off-hand':
          player.setOffHand(present);
          return;
        case 'float-weapon':
          player.setFloatWeapon(present);
          return;
        case 'back':
          player.setBack(present);
          return;
        case 'palette':
          player.setPalette(present ?? 'original');
          return;
      }
    }

    private defaultDirection(): string {
      const bundle = this.rigValue;
      if (!bundle) return 'R';
      return createRigPlayer(bundle).step(0).direction;
    }

    private startController(): void {
      this.ensureController();
      this.controller?.start();
      this.renderPausedFrame();
    }

    private renderPausedFrame(): void {
      if (!this.paused || !this.controller || !this.connected) return;
      this.drawCurrentFrame?.();
    }

    private releaseController(): void {
      this.controller?.stop();
      this.controller = null;
      this.drawCurrentFrame = null;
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
      if (this.controller || !this.rigValue) return;
      const bundle = this.rigValue;
      const canvas = this.ensureCanvas();
      const context = canvas.getContext('2d');
      if (canvas.width !== bundle.cell) canvas.width = bundle.cell;
      if (canvas.height !== bundle.cell) canvas.height = bundle.cell;
      this.applyScale();
      const paint = (frame: RgbaSprite): void => {
        if (this.controller !== controller || this.context !== context) return;
        if (!context) return;
        if (canvas.width !== frame.width) canvas.width = frame.width;
        if (canvas.height !== frame.height) canvas.height = frame.height;
        this.applyScale();
        drawRigFrame(context, frame, { flip: this.flip });
      };
      const onFrame = (frame: RgbaSprite, _state: RigRenderState): void => {
        paint(frame);
      };
      const controller = new RigController({
        bundle,
        onFrame,
        paused: this.paused,
        vfxBank: this.vfxBankValue ?? undefined,
        showVfx: this.showVfxValue,
      });
      for (const name of PXS_RIG_PLAYER_ATTRIBUTES) {
        const value = this.getAttribute(name);
        if (value === null && PXS_RIG_SLOT_ATTRIBUTES[name] === true) continue;
        this.applyAttribute(controller.player, name, value);
      }
      this.attributeChangedCallback('scale', null, this.getAttribute('scale'));
      this.context = context;
      this.controller = controller;
      this.drawCurrentFrame = () => {
        if (this.controller !== controller || this.context !== context) return;
        paint(controller.player.renderFrame());
      };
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

  dom.customElements.define('pxs-rig', PxsRigElement);
  return true;
}
