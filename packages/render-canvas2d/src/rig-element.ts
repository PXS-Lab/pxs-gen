import { createRigPlayer, loadRig, loadVfxBank } from '@pxs-gen/runtime';
import type {
  ActionIntent,
  EquipmentSlotLoadout,
  HairOcclusionMode,
  PlayIntentOptions,
  RigCharacterBundle,
  RigPlayer,
  RigRenderState,
  RgbaSprite,
  VfxBank,
  WeaponCarryMode,
} from '@pxs-gen/runtime';
import { drawRigFrame, RigController } from './rig-renderer.ts';
import type { CanvasLike, PixelDrawingContext } from './rig-renderer.ts';

/** JSX attributes and properties accepted by `<pxs-rig>`. */
export interface PxsRigElementAttributes {
  id?: string;
  src?: string;
  'vfx-src'?: string;
  rig?: RigCharacterBundle | null;
  action?: string;
  direction?: string;
  outfit?: string | null;
  weapon?: string | null;
  hat?: string | null;
  'main-hand'?: string | null;
  'off-hand'?: string | null;
  'float-weapon'?: string | null;
  back?: string | null;
  palette?: string | null;
  scale?: number | string;
  flip?: boolean | string;
  paused?: boolean | string;
  'show-vfx'?: boolean | string;
  'hair-mode'?: HairOcclusionMode | null;
  'carry-mode'?: WeaponCarryMode | null;
  'unified-outline'?: boolean | string;
  class?: string;
  className?: string;
  style?: string;
  role?: string;
  children?: unknown;
}

export interface PxsRigElement extends HTMLElement {
  rig: RigCharacterBundle | null;
  vfxBank: VfxBank | null;
  showVfx: boolean;
  readonly controller: RigController | null;
  readonly player: RigPlayer | null;
  readonly frame: RgbaSprite | null;
  play(actionId: string): void;
  playIntent(intent: ActionIntent, opts?: PlayIntentOptions): void;
  setLoadout(loadout: EquipmentSlotLoadout): void;
}

export interface PxsRigIntrinsicElements {
  'pxs-rig': PxsRigElementAttributes;
}

declare global {
  /** DOM-free fallback; merges with lib.dom when a DOM library is present. */
  interface HTMLElement {}
  interface HTMLElementTagNameMap {
    'pxs-rig': PxsRigElement;
  }
}

const PXS_RIG_OBSERVED_ATTRIBUTES = [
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
] as const;

const PXS_RIG_PLAYER_ATTRIBUTES = [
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
  'hair-mode',
  'carry-mode',
  'unified-outline',
] as const;

/** Slot attributes are skipped during replay when absent so legacy weapon/hat survive and weaponless/hatless rigs mount cleanly. */
const PXS_RIG_SLOT_ATTRIBUTES: Readonly<Record<string, true>> = {
  weapon: true,
  hat: true,
  'main-hand': true,
  'off-hand': true,
  'float-weapon': true,
  back: true,
};

function supportsSlot(schema: ReturnType<RigPlayer['getSchema']>, id: string): boolean {
  return schema.equipmentSlots.some((slot) => slot.id === id);
}

function asError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

export function definePxsRig(): boolean {
  type ElementBase = {
    appendChild(child: CanvasLike): unknown;
    getAttribute(name: string): string | null;
    setAttribute(name: string, value: string): void;
    dispatchEvent?(event: unknown): boolean;
  };
  interface DomGlobals {
    HTMLElement: new () => ElementBase;
    customElements: { get(name: string): unknown; define(name: string, constructor: unknown): void };
    document: { createElement(tagName: 'canvas'): CanvasLike };
    CustomEvent?: new (type: string, init?: { detail?: unknown }) => unknown;
  }

  const dom = globalThis as unknown as DomGlobals;
  if (dom.customElements.get('pxs-rig') !== undefined) return false;
  const Base = dom.HTMLElement;

  class PxsRigElement extends Base {
    static readonly observedAttributes = PXS_RIG_OBSERVED_ATTRIBUTES;

    private canvas: CanvasLike | null = null;
    private context: PixelDrawingContext | null = null;
    private rigValue: RigCharacterBundle | null = null;
    private vfxBankValue: VfxBank | null = null;
    private showVfxValue: boolean | undefined;
    private controllerValue: RigController | null = null;
    private rigAbort: AbortController | null = null;
    private vfxAbort: AbortController | null = null;
    private rigLoadToken = 0;
    private vfxLoadToken = 0;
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
      if (!value || !this.connected) {
        this.releaseController();
        this.rigValue = value;
        return;
      }
      this.mountController(value);
    }

    get controller(): RigController | null {
      return this.controllerValue;
    }

    get player(): RigPlayer | null {
      return this.controller?.player ?? null;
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
      this.loadRigFromSrc();
      this.loadVfxFromSrc();
      if (!this.rigValue) return;
      this.startController();
    }

    disconnectedCallback(): void {
      this.connected = false;
      this.rigLoadToken += 1;
      this.vfxLoadToken += 1;
      this.rigAbort?.abort();
      this.vfxAbort?.abort();
      this.rigAbort = null;
      this.vfxAbort = null;
      this.controller?.stop();
    }

    play(actionId: string): void {
      this.controller?.player.play(actionId);
      this.renderPausedFrame();
    }

    playIntent(intent: ActionIntent, opts?: PlayIntentOptions): void {
      this.controller?.player.playIntent(intent, opts);
      this.renderPausedFrame();
    }

    setLoadout(loadout: EquipmentSlotLoadout): void {
      this.controller?.player.setLoadout(loadout);
      this.renderPausedFrame();
    }

    attributeChangedCallback(name: string, _oldValue: string | null, value: string | null): void {
      if (name === 'scale') {
        this.scale = this.parseScale(value);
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
      if (name === 'src') {
        if (this.connected) this.loadRigFromSrc();
        return;
      }
      if (name === 'vfx-src') {
        if (this.connected) this.loadVfxFromSrc();
        return;
      }
      if (!this.controller) return;
      this.applyAttribute(this.controller.player, name, value);
      this.renderPausedFrame();
    }

    private parseScale(value: string | null): number {
      const parsed = value === null || value === '' ? 1 : Number(value);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        throw new RangeError(`scale must be a positive finite number, got "${String(value)}"`);
      }
      return parsed;
    }

    private applyAttribute(
      player: RigPlayer,
      name: string,
      value: string | null,
      bundle: RigCharacterBundle | null = this.rigValue,
    ): void {
      const present = value !== null && value !== '' ? value : null;
      switch (name) {
        case 'action':
          if (present) player.play(present);
          return;
        case 'direction':
          player.setDirection(present ?? this.defaultDirection(bundle));
          return;
        case 'outfit':
          player.setOutfit(present);
          return;
        case 'weapon': {
          const schema = player.getSchema();
          if (
            schema.primaryWeaponSlot === null
            && !supportsSlot(schema, 'hand_R')
            && !supportsSlot(schema, 'weapon_float')
          ) {
            return;
          }
          player.setWeapon(present);
          return;
        }
        case 'hat':
          if (!supportsSlot(player.getSchema(), 'headgear')) return;
          player.setHat(present);
          return;
        case 'main-hand':
          if (!supportsSlot(player.getSchema(), 'hand_R')) return;
          player.setMainHand(present);
          return;
        case 'off-hand':
          if (!supportsSlot(player.getSchema(), 'hand_L')) return;
          player.setOffHand(present);
          return;
        case 'float-weapon':
          if (!supportsSlot(player.getSchema(), 'weapon_float')) return;
          player.setFloatWeapon(present);
          return;
        case 'back':
          if (!supportsSlot(player.getSchema(), 'back')) return;
          player.setBack(present);
          return;
        case 'palette':
          player.setPalette(present ?? 'original');
          return;
        case 'hair-mode':
          player.setHairMode(present as HairOcclusionMode | null);
          return;
        case 'carry-mode':
          player.setCarryMode(present as WeaponCarryMode | null);
          return;
        case 'unified-outline':
          player.setUnifiedOutline(value !== null && value !== 'false' && value !== '0');
          return;
      }
    }

    private loadRigFromSrc(): void {
      const src = this.getAttribute('src');
      this.rigAbort?.abort();
      this.rigAbort = null;
      const token = ++this.rigLoadToken;
      if (!this.connected || !src) return;
      const abort = new AbortController();
      this.rigAbort = abort;
      void loadRig(src, { signal: abort.signal }).then(
        (bundle) => {
          if (!this.connected || token !== this.rigLoadToken) return;
          this.rigAbort = null;
          try {
            this.rig = bundle;
          } catch (error) {
            this.rig = null;
            this.dispatchRigEvent('pxs-error', { error: asError(error), source: 'rig' });
            return;
          }
          this.dispatchRigEvent('pxs-load', { rig: bundle, vfxBank: this.vfxBankValue });
        },
        (error: unknown) => {
          if (!this.connected || token !== this.rigLoadToken) return;
          this.rigAbort = null;
          this.dispatchRigEvent('pxs-error', { error: asError(error), source: 'rig' });
        },
      );
    }

    private loadVfxFromSrc(): void {
      const src = this.getAttribute('vfx-src');
      this.vfxAbort?.abort();
      this.vfxAbort = null;
      const token = ++this.vfxLoadToken;
      if (!this.connected || !src) return;
      const abort = new AbortController();
      this.vfxAbort = abort;
      void loadVfxBank(src, { signal: abort.signal }).then(
        (bank) => {
          if (!this.connected || token !== this.vfxLoadToken) return;
          this.vfxAbort = null;
          const previousBank = this.vfxBankValue;
          try {
            this.vfxBank = bank;
            // Validate the active render path now so running rigs fail during fulfillment.
            this.controller?.player.renderFrame();
          } catch (error) {
            this.vfxBankValue = previousBank;
            this.controller?.player.setVfxBank(previousBank ?? undefined);
            this.dispatchRigEvent('pxs-error', { error: asError(error), source: 'vfx' });
            return;
          }
          this.dispatchRigEvent('pxs-load', { rig: this.rigValue, vfxBank: bank });
        },
        (error: unknown) => {
          if (!this.connected || token !== this.vfxLoadToken) return;
          this.vfxAbort = null;
          this.dispatchRigEvent('pxs-error', { error: asError(error), source: 'vfx' });
        },
      );
    }

    private dispatchRigEvent(type: string, detail: Record<string, unknown>): void {
      const Ctor = dom.CustomEvent;
      if (typeof Ctor !== 'function') return;
      const dispatch = this.dispatchEvent;
      if (typeof dispatch !== 'function') return;
      dispatch.call(this, new Ctor(type, { detail }));
    }

    private defaultDirection(bundle: RigCharacterBundle | null = this.rigValue): string {
      if (!bundle) return 'R';
      return createRigPlayer(bundle).step(0).direction;
    }

    private startController(): void {
      if (!this.rigValue) return;
      if (this.controllerValue) {
        this.controllerValue.start();
        this.renderPausedFrame();
        return;
      }
      this.mountController(this.rigValue);
    }

    private renderPausedFrame(): void {
      if (!this.paused || !this.controller || !this.connected) return;
      this.drawCurrentFrame?.();
    }

    private releaseController(): void {
      this.controller?.stop();
      this.controllerValue = null;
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

    private mountController(bundle: RigCharacterBundle): void {
      const canvas = this.ensureCanvas();
      const context = canvas.getContext('2d');
      const paint = (frame: RgbaSprite): void => {
        if (this.controllerValue !== controller || this.context !== context) return;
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
      let nextScale: number;
      let initialFrame: RgbaSprite;
      try {
        for (const name of PXS_RIG_PLAYER_ATTRIBUTES) {
          const value = this.getAttribute(name);
          if (value === null && PXS_RIG_SLOT_ATTRIBUTES[name] === true) continue;
          this.applyAttribute(controller.player, name, value, bundle);
        }
        nextScale = this.parseScale(this.getAttribute('scale'));
        initialFrame = controller.player.renderFrame();
      } catch (error) {
        controller.stop();
        throw error;
      }
      // Commit only after candidate build, attribute replay, scale check, and initial frame succeed.
      this.releaseController();
      this.rigValue = bundle;
      this.scale = nextScale;
      this.context = context;
      this.controllerValue = controller;
      this.drawCurrentFrame = () => {
        if (this.controllerValue !== controller || this.context !== context) return;
        paint(controller.player.renderFrame());
      };
      if (canvas.width !== initialFrame.width) canvas.width = initialFrame.width;
      if (canvas.height !== initialFrame.height) canvas.height = initialFrame.height;
      this.applyScale();
      controller.start();
      this.renderPausedFrame();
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
