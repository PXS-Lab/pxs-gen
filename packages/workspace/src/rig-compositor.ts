/**
 * NB3-Rig 3-layer Z-order socket compositor.
 *
 * Layers: Back (sockets with layer:'back') -> Core (base sprite) -> Front (layers:'front').
 * Supports anchored nearest-neighbor rotation, left/right mirror, and an optional
 * unified 1px outer outline applied to the assembled silhouette.
 */

import type { SocketId, SocketLayer } from './rig-profile.ts';
import type { SocketPose } from './ik-emitter.ts';

export type Rgb3 = readonly [number, number, number];
export type MountKind = 'weapon_grip' | 'headwear' | 'back';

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
  /** Headgear slot exclusivity: hides hair_top when true. */
  hidesHairTop?: boolean;
}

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
}

export interface HairLayerSprites {
  /** Hair base layer (bangs/sideburns/nape + exposed crown outline cap). */
  base: RgbaSprite;
  /** Removable top hair layer in cell coordinates. */
  top: RgbaSprite;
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

export interface ComposeOptions {
  base: RgbaSprite;
  sockets: Readonly<Record<SocketId, SocketPose>>;
  attachments?: readonly Attachment[];
  unifiedOutline?: boolean;
  outlineColor?: Rgb3;
  /** Mirrors final cell horizontally (Left-facing auto-mirror). */
  flipX?: boolean;
  /** Explicit two-layer hair sprites; omit to render the original strip directly. */
  hair?: HairLayerSprites;
  /** False hides hair_top and exposes hair_base with its crisp outline cap. */
  showHairTop?: boolean;
  /** Optional hair_top transform; presence renders top as a separate layer. */
  hairTop?: HairTopTransform;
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
      if (src.rgba[s + 3] < 128) continue;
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
      if (src.rgba[s + 3] < 128) continue;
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
      if (src[s + 3] < 128) continue;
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
      if (out[p + 3] >= 128) continue;
      const adjacent = (x > 0 && rgba[p - 4 + 3] >= 128)
        || (x < w - 1 && rgba[p + 4 + 3] >= 128)
        || (y > 0 && rgba[p - w * 4 + 3] >= 128)
        || (y < h - 1 && rgba[p + w * 4 + 3] >= 128);
      if (!adjacent) continue;
      // Keep diagonal-only corners transparent for clean pixel silhouettes.
      out[p] = color[0]; out[p + 1] = color[1]; out[p + 2] = color[2]; out[p + 3] = 255;
    }
  }
  return { width: w, height: h, rgba: out };
}

function attachmentRotation(att: Attachment, socket: SocketPose): number {
  if (att.rotationDeg !== undefined) return att.rotationDeg;
  if (att.gear.rotateWithSocket ?? att.gear.mount === 'weapon_grip') {
    const axis = att.gear.defaultAxisDeg ?? -90;
    return socket.angleDeg - axis;
  }
  return 0;
}

/**
 * Composes one 64x64 (profile cell) frame with Back/Core/Front Z-order sockets,
 * optional unified outer outline, and optional left/right mirror.
 */
export function composeRigFrame(options: ComposeOptions): RgbaSprite {
  const base = options.base;
  const w = base.width, h = base.height;
  const dest: RgbaSprite = { width: w, height: h, rgba: new Uint8Array(w * h * 4) };
  const attachments = options.attachments ?? [];
  const layers: Record<SocketLayer, Attachment[]> = { back: [], front: [] };
  for (const att of attachments) {
    const socket = options.sockets[att.socket];
    const layer = att.layer ?? socket.layer;
    layers[layer].push(att);
  }
  for (const layer of ['back', 'front'] as const) {
    layers[layer].sort((a, b) => (options.sockets[a.socket]?.z ?? 0) - (options.sockets[b.socket]?.z ?? 0));
  }
  const drawAttachments = (layer: SocketLayer): void => {
    for (const att of layers[layer]) {
      const socket = options.sockets[att.socket];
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
  const hair = options.hair;
  const autoHideHairTop = attachments.some((att) => att.gear.mount === 'headwear' && att.gear.hidesHairTop === true);
  const showHairTop = !autoHideHairTop && options.showHairTop !== false;
  const topTransform = options.hairTop;
  const useHairLayers = hair !== undefined && (!showHairTop || topTransform !== undefined);
  const drawHairTop = (): void => {
    if (!hair || !showHairTop || topTransform === undefined) return;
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
  if (useHairLayers && showHairTop && topTransform?.layer === 'back') drawHairTop();
  drawAttachments('back');
  if (useHairLayers && hair) {
    const core = new Uint8Array(base.rgba);
    for (let i = 0; i < hair.top.width * hair.top.height; i += 1) {
      if (hair.top.rgba[i * 4 + 3]! >= 128) core.fill(0, i * 4, i * 4 + 4);
    }
    blitSprite(dest, { width: base.width, height: base.height, rgba: core }, 0, 0);
    blitSprite(dest, hair.base, 0, 0);
  } else {
    blitSprite(dest, base, 0, 0);
  }
  if (useHairLayers && showHairTop && topTransform?.layer !== 'back') drawHairTop();
  drawAttachments('front');
  let result: RgbaSprite = dest;
  if (options.unifiedOutline) result = applyUnifiedOutline(result, options.outlineColor ?? [0, 0, 0]);
  if (options.flipX) result = mirrorRgbaX(result);
  return result;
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
