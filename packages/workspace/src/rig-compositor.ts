/**
 * NB3-Rig 3-layer Z-order socket compositor.
 *
 * Layers: Back (sockets with layer:'back') -> Core (base sprite) -> Front (layers:'front').
 * Supports anchored nearest-neighbor rotation, left/right mirror, and an optional
 * unified 1px outer outline applied to the assembled silhouette.
 */

import type { HairOcclusionMode, SocketId, SocketLayer } from './rig-profile.ts';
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
  /** Headgear hair occlusion mode: helmet hides back+top, hat hides top, accessory keeps all. */
  hairMode?: HairOcclusionMode;
  /** Legacy pre-hairMode flag (true -> 'hat', false -> 'accessory'). */
  hidesHairTop?: boolean;
}

export interface HairLayerSprite extends RgbaSprite {
  /** 1-byte per-pixel mask of actual hair pixels (excludes owned outline pixels). */
  hairMask?: Uint8Array;
  /** Outline RGB resolved through the active palette/LUT for exposed-hair caps. */
  outlineColor?: Rgb3;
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

export interface ComposeOptions {
  base: RgbaSprite;
  sockets: Readonly<Record<SocketId, SocketPose>>;
  attachments?: readonly Attachment[];
  unifiedOutline?: boolean;
  outlineColor?: Rgb3;
  /** Mirrors final cell horizontally (Left-facing auto-mirror). */
  flipX?: boolean;
  /** Explicit three-layer hair sprites; omit to render the original strip directly. */
  hair?: HairLayerSprites;
  /** Manual per-layer visibility toggles (headgear occlusion still applies). */
  hairVisibility?: HairLayerVisibility;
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

/**
 * Removes tiny detached opaque islands (< minSize px) near hidden hair layers,
 * preserving base details and visible-hair pixels outside that zone.
 */
function pruneSmallOpaqueComponents(
  rgba: Uint8Array,
  width: number,
  height: number,
  hiddenMask: Uint8Array,
  visibleHairMask: Uint8Array,
  minSize = 8,
): void {
  const total = width * height;
  const seen = new Uint8Array(total);
  const stack: number[] = [];
  for (let start = 0; start < total; start += 1) {
    if (seen[start] === 1 || rgba[start * 4 + 3]! < 128) continue;
    const component: number[] = [];
    seen[start] = 1;
    stack.push(start);
    while (stack.length > 0) {
      const p = stack.pop()!;
      component.push(p);
      const x = p % width;
      const y = (p - x) / width;
      for (let dy = -1; dy <= 1; dy += 1) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -1; dx <= 1; dx += 1) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          const np = ny * width + nx;
          if (seen[np] === 0 && rgba[np * 4 + 3]! >= 128) {
            seen[np] = 1;
            stack.push(np);
          }
        }
      }
    }
    if (component.length < minSize) {
      let touchesHidden = false;
      let touchesVisibleHair = false;
      for (const p of component) {
        if (visibleHairMask[p] === 1) touchesVisibleHair = true;
        const cx = p % width;
        const cy = (p - cx) / width;
        for (let dy = -2; dy <= 2 && !touchesHidden; dy += 1) {
          const ny = cy + dy;
          if (ny < 0 || ny >= height) continue;
          for (let dx = -2; dx <= 2; dx += 1) {
            const nx = cx + dx;
            if (nx < 0 || nx >= width) continue;
            if (hiddenMask[ny * width + nx] === 1) {
              touchesHidden = true;
              break;
            }
          }
        }
      }
      if (touchesHidden && !touchesVisibleHair) {
        for (const p of component) rgba.fill(0, p * 4, p * 4 + 4);
      }
    }
  }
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
  const topTransform = options.hairTop;
  const headMode = headgearHairMode(attachments);
  const manual = options.hairVisibility ?? {};
  const showBangs = manual.bangs !== false;
  const showBack = manual.back !== false && headMode !== 'helmet';
  const showTop = manual.top !== false && (headMode === null || headMode === 'accessory');
  const anyHidden = !showBangs || !showBack || !showTop;
  const topTransformed = showTop && topTransform !== undefined;
  const useHairLayers = hair !== undefined && (anyHidden || topTransformed);
  const outlineColor = options.outlineColor ?? [0, 0, 0];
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
  if (useHairLayers && topTransformed && topTransform?.layer === 'back') drawHairTop();
  drawAttachments('back');
  if (useHairLayers && hair) {
    const w = base.width, h = base.height;
    const core = new Uint8Array(base.rgba);
    for (const layer of [hair.bangs, hair.back, hair.top]) {
      for (let i = 0; i < w * h; i += 1) {
        if (layer.rgba[i * 4 + 3]! >= 128) core.fill(0, i * 4, i * 4 + 4);
      }
    }
    const visibleLayers: HairLayerSprite[] = [];
    if (showBack) visibleLayers.push(hair.back);
    if (showBangs) visibleLayers.push(hair.bangs);
    if (showTop && !topTransformed) visibleLayers.push(hair.top);
    const body = { width: w, height: h, rgba: core };
    for (const layer of visibleLayers) blitSprite(body, layer, 0, 0);
    const visibleHairMask = new Uint8Array(w * h);
    for (const layer of visibleLayers) {
      if (!layer.hairMask) continue;
      for (let i = 0; i < w * h; i += 1) if (layer.hairMask[i] === 1) visibleHairMask[i] = 1;
    }
    if (anyHidden) {
      const hiddenMask = new Uint8Array(w * h);
      const hiddenLayers = [
        ...(showBack ? [] : [hair.back]),
        ...(showBangs ? [] : [hair.bangs]),
        ...(showTop ? [] : [hair.top]),
      ];
      for (const layer of hiddenLayers) {
        for (let i = 0; i < w * h; i += 1) {
          if (layer.rgba[i * 4 + 3]! >= 128) hiddenMask[i] = 1;
        }
      }
      pruneSmallOpaqueComponents(body.rgba, w, h, hiddenMask, visibleHairMask, 8);
    }
    // Crisp 1px outline cap along exposed visible-hair boundaries when layers are hidden.
    if (anyHidden && visibleLayers.some((layer) => layer.hairMask !== undefined)) {
      const capColor = visibleLayers.find((layer) => layer.outlineColor !== undefined)?.outlineColor ?? outlineColor;
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          const p = y * w + x;
          if (body.rgba[p * 4 + 3]! >= 128) continue;
          const nearHair = (x > 0 && visibleHairMask[p - 1] === 1)
            || (x < w - 1 && visibleHairMask[p + 1] === 1)
            || (y > 0 && visibleHairMask[p - w] === 1)
            || (y < h - 1 && visibleHairMask[p + w] === 1);
          if (!nearHair) continue;
          body.rgba[p * 4] = capColor[0];
          body.rgba[p * 4 + 1] = capColor[1];
          body.rgba[p * 4 + 2] = capColor[2];
          body.rgba[p * 4 + 3] = 255;
        }
      }
    }
    blitSprite(dest, body, 0, 0);
  } else {
    blitSprite(dest, base, 0, 0);
  }
  if (useHairLayers && topTransformed && topTransform?.layer !== 'back') drawHairTop();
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
