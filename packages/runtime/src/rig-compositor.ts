/**
 * Zero-DOM, zero-dependency NB3-Rig non-destructive layered compositor.
 *
 * Mirrors `packages/workspace/src/rig-compositor.ts` semantics: Z order is
 * back attachments (Z0) -> hair_back (Z1) -> base_body (Z2) -> outfit (Z3)
 * -> hair_bangs (Z4) -> hair_top (Z5) -> front attachments (Z6 headgear,
 * Z7 hand weapon) -> optional unified outer outline (Z8). Base pixels are
 * never dug out, pruned or capped when hair/outfit/headgear layers are hidden.
 */

import { decodeRigIndices } from './rig-codec.ts';
import { getCachedVfxIndices, resolveActiveVfx } from './vfx-player.ts';
import type { VfxBank, VfxLayer, VfxRef } from './vfx-types.ts';
import type {
  HairOcclusionMode,
  MountKind,
  PaletteLutSet,
  RigLayerKey,
  Rgb,
  SerializedIndexedLayer,
  SerializedIndexedSprite,
  SocketId,
  SocketLayer,
  SocketPose,
} from './rig-types.ts';

export type { MountKind, RigLayerKey };

export type Rgb3 = Rgb;

export interface RgbaSprite {
  width: number;
  height: number;
  rgba: Uint8Array;
}

export interface GearSprite extends RgbaSprite {
  /** Anchor point in continuous sprite pixel coords (pixel centers are at +0.5). */
  anchor: { x: number; y: number };
  mount: MountKind;
  /** Rotation follows the socket angleDeg when true (weapons on forearms). */
  rotateWithSocket?: boolean;
  /** Item's upright axis angle in screen coords; upright = -90deg (top = -Y). */
  defaultAxisDeg?: number;
  /** Headgear hair occlusion mode: helmet hides back+top, hat hides top, accessory keeps all. 'helmet' is deprecated and retained for decoder compatibility. */
  hairMode?: HairOcclusionMode;
  /** Legacy pre-hairMode flag (true -> 'hat', false -> 'accessory'). */
  hidesHairTop?: boolean;
}

export type HairLayerSprite = RgbaSprite;

export interface Attachment {
  gear: GearSprite;
  socket: SocketId;
  layer?: SocketLayer;
  /** Target-space pixel nudge applied after socket placement. */
  offset?: { x?: number; y?: number };
  /** Optional rotation override in screen-clockwise degrees. */
  rotationDeg?: number;
  /** Optional per-attachment scale factor (nearest-neighbor). */
  scale?: number;
  /** Optional effective hair occlusion override (from slot override resolution). */
  hairMode?: HairOcclusionMode;
}

export interface HairLayerSprites {
  /** Forehead bangs + tight inner temple strands; always visible under headgear. */
  bangs: HairLayerSprite;
  /** Back-of-head volume, nape tufts and outer side hair. */
  back: HairLayerSprite;
  /** Upper crown hair and top tufts above the brim line. */
  top: HairLayerSprite;
}

export interface HairLayerVisibility {
  bangs?: boolean;
  back?: boolean;
  top?: boolean;
}

export interface HairTopTransform {
  dx?: number;
  dy?: number;
  anchor?: { x?: number; y?: number };
  rotationDeg?: number;
  layer?: SocketLayer;
  /** Nearest-neighbor scale factor around the cell origin. */
  scale?: number;
}

export const DEFAULT_Z_ORDER: readonly RigLayerKey[] = ['back', 'hair_back', 'base_body', 'outfit', 'hair_bangs', 'hair_top', 'front', 'outline'];

export interface ComposeOptions {
  /** Z2 complete bald base_body sprite (contains full head/face/body; never dug out). */
  base: RgbaSprite;
  /** Hair occlusion from the active outfit: 'full' hides bangs/back/top, 'top' hides hair_top. */
  headOcclude?: 'none' | 'top' | 'full';
  /** Drops mount:'headwear' attachments before hair-mode resolution. */
  suppressHeadgear?: boolean;
  sockets?: Readonly<Partial<Record<SocketId, SocketPose>>>;
  attachments?: readonly Attachment[];
  unifiedOutline?: boolean;
  outlineColor?: Rgb3;
  /** Mirrors final cell horizontally (Left-facing auto-mirror). */
  flipX?: boolean;
  /** Z3 independent outfit layer (transparent above neckY), or full character frame when `completeSkin` is true. */
  outfit?: RgbaSprite;
  /** When true and `outfit` is provided, skips `hair_back`, `base_body`, `hair_bangs`, and `hair_top`. Defaults to false. */
  completeSkin?: boolean;
  /** Explicit Z1/Z4/Z5 three-layer hair sprites; omit to render base only. */
  hair?: HairLayerSprites;
  /** Manual per-layer visibility toggles (headgear occlusion still applies). */
  hairVisibility?: HairLayerVisibility;
  /** Optional hair_top transform; presence renders top as a separate layer. */
  hairTop?: HairTopTransform;
  /** Explicit layer render order; omitted layers (e.g. hair_bangs on N) are skipped. */
  zOrder?: readonly RigLayerKey[];
  vfxBank?: VfxBank;
  vfxRefs?: readonly VfxRef[];
  actionId?: string;
  frameIndex?: number;
  direction?: string;
  showVfx?: boolean;
  palette?: string;
}

function clampInt(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Nearest-neighbor copy of an opaque sprite onto a destination sprite at integer offset. */
export function blitSprite(dest: RgbaSprite, src: RgbaSprite, dx: number, dy: number): void {
  for (let y = 0; y < src.height; y += 1) {
    const ty = dy + y;
    if (ty < 0 || ty >= dest.height) continue;
    for (let x = 0; x < src.width; x += 1) {
      const tx = dx + x;
      if (tx < 0 || tx >= dest.width) continue;
      const s = (y * src.width + x) * 4;
      if (src.rgba[s + 3]! < 128) continue;
      dest.rgba.set(src.rgba.subarray(s, s + 4), (ty * dest.width + tx) * 4);
    }
  }
}

/** Resizes an RGBA sprite with nearest-neighbor sampling (pixel-art safe). */
export function resizeNearest(src: RgbaSprite, width: number, height: number): RgbaSprite {
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    const sy = Math.min(src.height - 1, Math.floor(((y + 0.5) * src.height) / height));
    for (let x = 0; x < width; x += 1) {
      const sx = Math.min(src.width - 1, Math.floor(((x + 0.5) * src.width) / width));
      const s = (sy * src.width + sx) * 4;
      if (src.rgba[s + 3]! < 128) continue;
      rgba.set(src.rgba.subarray(s, s + 4), (y * width + x) * 4);
    }
  }
  return { width, height, rgba };
}

/** Mirrors a sprite/cell horizontally pixel-perfectly. */
export function mirrorRgbaX(img: RgbaSprite): RgbaSprite {
  const rgba = new Uint8Array(img.width * img.height * 4);
  for (let y = 0; y < img.height; y += 1) {
    for (let x = 0; x < img.width; x += 1) {
      const sx = img.width - 1 - x;
      const s = (y * img.width + sx) * 4;
      rgba.set(img.rgba.subarray(s, s + 4), (y * img.width + x) * 4);
    }
  }
  return { width: img.width, height: img.height, rgba };
}

/**
 * Draws a gear sprite rotated clockwise around its anchor and placed at (targetX, targetY)
 * in continuous cell coordinates. Uses nearest-neighbor sampling only (hard pixel edges).
 */
export function drawGear(
  dest: RgbaSprite,
  gear: GearSprite,
  targetX: number,
  targetY: number,
  rotationDeg: number,
): void {
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const src = gear.rgba;
  const sw = gear.width, sh = gear.height;
  const ax = gear.anchor.x, ay = gear.anchor.y;
  // Bounding box of gear corners after rotation around anchor, translated to target.
  const corners: Array<readonly [number, number]> = [
    [0, 0], [sw, 0], [0, sh], [sw, sh],
  ];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [cx, cy] of corners) {
    const dx = cx - ax, dy = cy - ay;
    const rx = dx * cos - dy * sin + targetX;
    const ry = dx * sin + dy * cos + targetY;
    if (rx < minX) minX = rx; if (rx > maxX) maxX = rx;
    if (ry < minY) minY = ry; if (ry > maxY) maxY = ry;
  }
  const x0 = clampInt(Math.floor(minX), 0, dest.width - 1);
  const x1 = clampInt(Math.ceil(maxX), 0, dest.width - 1);
  const y0 = clampInt(Math.floor(minY), 0, dest.height - 1);
  const y1 = clampInt(Math.ceil(maxY), 0, dest.height - 1);
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const dx = x + 0.5 - targetX;
      const dy = y + 0.5 - targetY;
      // Inverse rotate into gear local space.
      const gx = ax + dx * cos + dy * sin;
      const gy = ay - dx * sin + dy * cos;
      const ix = Math.floor(gx), iy = Math.floor(gy);
      if (ix < 0 || ix >= sw || iy < 0 || iy >= sh) continue;
      const s = (iy * sw + ix) * 4;
      if (src[s + 3]! < 128) continue;
      dest.rgba.set(src.subarray(s, s + 4), (y * dest.width + x) * 4);
    }
  }
}

/** Adds a 1px closed outer outline around the assembled silhouette. */
export function applyUnifiedOutline(img: RgbaSprite, color: Rgb3 = [0, 0, 0]): RgbaSprite {
  const { width: w, height: h, rgba } = img;
  const out = new Uint8Array(rgba);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const p = (y * w + x) * 4;
      if (out[p + 3]! >= 128) continue;
      const adjacent = (x > 0 && rgba[p - 4 + 3]! >= 128)
        || (x < w - 1 && rgba[p + 4 + 3]! >= 128)
        || (y > 0 && rgba[p - w * 4 + 3]! >= 128)
        || (y < h - 1 && rgba[p + w * 4 + 3]! >= 128);
      if (!adjacent) continue;
      // Keep diagonal-only corners transparent for clean pixel silhouettes.
      out[p] = color[0]; out[p + 1] = color[1]; out[p + 2] = color[2]; out[p + 3] = 255;
    }
  }
  return { width: w, height: h, rgba: out };
}

function effectiveHairMode(att: Attachment): HairOcclusionMode {
  if (att.hairMode !== undefined) return att.hairMode;
  if (att.gear.hairMode !== undefined) return att.gear.hairMode;
  if (att.gear.hidesHairTop !== undefined) return att.gear.hidesHairTop ? 'hat' : 'accessory';
  return 'accessory';
}

function headgearHairMode(attachments: readonly Attachment[]): HairOcclusionMode | null {
  let mode: HairOcclusionMode | null = null;
  for (const att of attachments) {
    if (att.gear.mount !== 'headwear') continue;
    const next = effectiveHairMode(att);
    if (next === 'helmet') return 'helmet';
    if (next === 'hat') mode = 'hat';
    else if (mode === null) mode = 'accessory';
  }
  return mode;
}

function attachmentRotation(att: Attachment, socket: SocketPose): number {
  if (att.rotationDeg !== undefined) return att.rotationDeg;
  // Passive weapon carries stay screen-upright (no rotation jitter).
  if (att.socket === 'weapon_float' || att.socket === 'back') return 0;
  if (att.gear.rotateWithSocket ?? att.gear.mount === 'weapon_grip') {
    const axis = att.gear.defaultAxisDeg ?? -90;
    return socket.angleDeg - axis;
  }
  return 0;
}

/**
 * Composes one cell frame with the full non-destructive Z order,
 * optional unified outer outline, and optional left/right mirror.
 */
export function composeRigFrame(options: ComposeOptions): RgbaSprite {
  const base = options.base;
  const w = base.width, h = base.height;
  const dest: RgbaSprite = { width: w, height: h, rgba: new Uint8Array(w * h * 4) };
  const rawAttachments = options.attachments ?? [];
  const attachments = options.suppressHeadgear
    ? rawAttachments.filter((att) => att.gear.mount !== 'headwear')
    : rawAttachments;
  const sockets = options.sockets ?? {};
  const vfxFrames = options.showVfx === false || options.vfxBank === undefined
    || options.vfxRefs === undefined || options.vfxRefs.length === 0
    ? []
    : resolveActiveVfx(
        options.vfxBank,
        options.actionId ?? '',
        options.frameIndex ?? 0,
        options.direction ?? 'R',
        options.vfxRefs,
      );
  const layers: Record<SocketLayer, Attachment[]> = { back: [], front: [] };
  for (const att of attachments) {
    const socket = sockets[att.socket];
    if (!socket) continue;
    const layer = att.layer ?? socket.layer;
    layers[layer].push(att);
  }
  for (const layer of ['back', 'front'] as const) {
    layers[layer].sort((a, b) => (sockets[a.socket]?.z ?? 0) - (sockets[b.socket]?.z ?? 0));
  }
  const drawAttachments = (layer: SocketLayer): void => {
    for (const att of layers[layer]) {
      const socket = sockets[att.socket];
      if (!socket) continue;
      const gear = att.scale !== undefined && att.scale !== 1
        ? (() => {
            const resized = resizeNearest(att.gear, Math.max(1, Math.round(att.gear.width * att.scale)), Math.max(1, Math.round(att.gear.height * att.scale)));
            return { ...att.gear, ...resized, anchor: { x: att.gear.anchor.x * att.scale, y: att.gear.anchor.y * att.scale } };
          })()
        : att.gear;
      drawGear(
        dest, gear,
        socket.x + (att.offset?.x ?? 0),
        socket.y + (att.offset?.y ?? 0),
        attachmentRotation(att, socket),
      );
    }
  };
  const drawVfx = (layer: VfxLayer): void => {
    for (const vfx of vfxFrames) {
      if (vfx.layer !== layer) continue;
      let anchorX = w / 2;
      let anchorY = h / 2;
      if (typeof vfx.anchor === 'string') {
        const socket = sockets[vfx.anchor as SocketId];
        if (!socket) continue;
        anchorX = socket.x;
        anchorY = socket.y;
      } else if (vfx.anchor !== undefined) {
        anchorX = vfx.anchor.x;
        anchorY = vfx.anchor.y;
      }
      const strip = renderIndexedSprite(vfx.asset.strip, options.palette ?? 'original', getCachedVfxIndices(vfx.asset));
      const frame = sliceCellFrame(strip, vfx.asset.cell, vfx.frameIndex);
      blitSprite(
        dest,
        frame,
        Math.round(anchorX - frame.width / 2 + vfx.offset.x),
        Math.round(anchorY - frame.height / 2 + vfx.offset.y),
      );
    }
  };
  const hair = options.hair;
  const topTransform = options.hairTop;
  const headMode = headgearHairMode(attachments);
  const manual = options.hairVisibility ?? {};
  const headOcclude = options.headOcclude ?? 'none';
  const showBangs = manual.bangs !== false && headOcclude !== 'full';
  const showBack = manual.back !== false && headMode !== 'helmet' && headOcclude !== 'full';
  const showTop = manual.top !== false && (headMode === null || headMode === 'accessory') && headOcclude !== 'full' && headOcclude !== 'top';
  const topTransformed = showTop && topTransform !== undefined;
  const drawHairTop = (): void => {
    if (!hair || !showTop || topTransform === undefined) return;
    const scale = topTransform.scale ?? 1;
    const anchor = topTransform.anchor ?? {};
    const resized = scale !== 1
      ? resizeNearest(hair.top, Math.max(1, Math.round(hair.top.width * scale)), Math.max(1, Math.round(hair.top.height * scale)))
      : hair.top;
    const gear: GearSprite = {
      ...resized,
      anchor: { x: (anchor.x ?? 0) * scale, y: (anchor.y ?? 0) * scale },
      mount: 'headwear',
      rotateWithSocket: false,
    };
    drawGear(dest, gear, topTransform.dx ?? 0, topTransform.dy ?? 0, topTransform.rotationDeg ?? 0);
  };
  const isCompleteSkin = options.outfit !== undefined && options.completeSkin === true;
  const zOrder = options.zOrder ?? DEFAULT_Z_ORDER;
  const hasOutline = zOrder.includes('outline');
  drawVfx('back');
  for (const layer of zOrder) {
    switch (layer) {
      case 'back':
        if (!isCompleteSkin && topTransformed && topTransform?.layer === 'back') drawHairTop();
        drawAttachments('back');
        break;
      case 'hair_back':
        if (!isCompleteSkin && showBack && hair) blitSprite(dest, hair.back, 0, 0);
        break;
      case 'base_body':
        if (!isCompleteSkin) blitSprite(dest, base, 0, 0);
        break;
      case 'outfit':
        if (options.outfit) blitSprite(dest, options.outfit, 0, 0);
        break;
      case 'hair_bangs':
        if (!isCompleteSkin && showBangs && hair) blitSprite(dest, hair.bangs, 0, 0);
        break;
      case 'hair_top':
        if (!isCompleteSkin) {
          if (showTop && hair && !topTransformed) blitSprite(dest, hair.top, 0, 0);
          else if (topTransformed && topTransform?.layer !== 'back') drawHairTop();
        }
        break;
      case 'front':
        drawAttachments('front');
        break;
      case 'outline':
        drawVfx('front');
        if (options.unifiedOutline) {
          const outlined = applyUnifiedOutline(dest, options.outlineColor ?? [0, 0, 0]);
          dest.rgba.set(outlined.rgba);
        }
        break;
    }
  }
  if (!hasOutline) drawVfx('front');
  const flipX = options.flipX ?? vfxFrames.some((vfx) => vfx.mirrored);
  return flipX ? mirrorRgbaX(dest) : dest;
}

/** Composes a horizontal strip of cells (1x4) for an action. */
export function composeRigStrip(
  frames: readonly RgbaSprite[],
  cell: number,
  composeFrame: (frameIndex: number) => RgbaSprite,
): RgbaSprite {
  const width = frames.length * cell;
  const rgba = new Uint8Array(width * cell * 4);
  frames.forEach((_, index) => {
    const frame = composeFrame(index);
    for (let y = 0; y < cell; y += 1) {
      rgba.set(frame.rgba.subarray(y * cell * 4, (y + 1) * cell * 4), (y * width + index * cell) * 4);
    }
  });
  return { width, height: cell, rgba };
}

function renderIndices(
  indices: Uint8Array,
  width: number,
  height: number,
  transparentIndex: number,
  colors: readonly Rgb[],
): RgbaSprite {
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < indices.length; i += 1) {
    const index = indices[i]!;
    if (index === transparentIndex || index >= colors.length) continue;
    const color = colors[index]!;
    rgba[i * 4] = color[0];
    rgba[i * 4 + 1] = color[1];
    rgba[i * 4 + 2] = color[2];
    rgba[i * 4 + 3] = 255;
  }
  return { width, height, rgba };
}

/** Decodes and LUT-remaps a serialized indexed sprite; `preset` falls back to the base palette. */
export function renderIndexedSprite(
  sprite: Omit<SerializedIndexedSprite, 'palette' | 'groups'> & { palette: readonly Rgb[] },
  preset: string = 'original',
  cachedIndices?: Uint8Array,
): RgbaSprite {
  const colors = sprite.luts[preset] ?? sprite.palette;
  const indices = cachedIndices ?? decodeRigIndices(sprite, sprite.width * sprite.height);
  return renderIndices(indices, sprite.width, sprite.height, sprite.transparentIndex, colors);
}

/** Decodes and LUT-remaps one indexed layer using its layer-family palette/LUT. */
export function renderIndexedLayer(
  layer: SerializedIndexedLayer,
  paletteSet: { palette: readonly Rgb[]; luts?: PaletteLutSet },
  preset: string = 'original',
): RgbaSprite {
  const colors = paletteSet.luts?.[preset] ?? paletteSet.palette;
  const indices = decodeRigIndices(layer, layer.width * layer.height);
  return renderIndices(indices, layer.width, layer.height, layer.transparentIndex, colors);
}

/** Slices one cell-sized frame out of a horizontal indexed strip. */
export function sliceCellFrame(strip: RgbaSprite, cell: number, index: number): RgbaSprite {
  const rgba = new Uint8Array(cell * cell * 4);
  for (let y = 0; y < cell; y += 1) {
    const start = (y * strip.width + index * cell) * 4;
    rgba.set(strip.rgba.subarray(start, start + cell * 4), y * cell * 4);
  }
  return { width: cell, height: cell, rgba };
}
