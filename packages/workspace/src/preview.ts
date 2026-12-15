import { compilePixelCharacter, PixelCompileError } from '@pxs-gen/pixel';
import type { PixelCharacter, PixelFrame } from '@pxs-gen/pixel';
import type { CharacterBundle, DirectionId, RGBA } from '@pxs-gen/protocol';

import { buildManifest, type PreviewOptions, type PreviewResult, type Rect } from './manifest.ts';
import { encodePng } from './png.ts';
import { WorkspaceError } from './transaction.ts';

const MAGENTA: RGBA = [255, 0, 255, 255];
const CYAN: RGBA = [0, 255, 255, 255];
const YELLOW: RGBA = [255, 255, 0, 255];
const RED: RGBA = [255, 0, 0, 255];
const BLUE: RGBA = [0, 128, 255, 255];
const DIRECTIONS: readonly DirectionId[] = ['e', 'w', 'n', 's', 'ne', 'nw', 'se', 'sw'];

function invalid(message: string, details?: unknown): never {
  throw new WorkspaceError('PREVIEW_INVALID', message, details);
}

function setPixel(rgba: Uint8Array, width: number, height: number, x: number, y: number, color: RGBA): void {
  if (x < 0 || y < 0 || x >= width || y >= height) return;
  const offset = (y * width + x) * 4;
  rgba[offset] = color[0];
  rgba[offset + 1] = color[1];
  rgba[offset + 2] = color[2];
  rgba[offset + 3] = color[3];
}

function line(rgba: Uint8Array, width: number, height: number, x0: number, y0: number, x1: number, y1: number, color: RGBA): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let error = dx + dy;
  let x = x0;
  let y = y0;
  while (true) {
    setPixel(rgba, width, height, x, y, color);
    if (x === x1 && y === y1) break;
    const doubled = 2 * error;
    if (doubled >= dy) {
      error += dy;
      x += sx;
    }
    if (doubled <= dx) {
      error += dx;
      y += sy;
    }
  }
}

function cross(rgba: Uint8Array, width: number, height: number, x: number, y: number, color: RGBA): void {
  line(rgba, width, height, x - 1, y, x + 1, y, color);
  line(rgba, width, height, x, y - 1, x, y + 1, color);
}

function outline(rgba: Uint8Array, width: number, height: number, rect: Rect, color: RGBA): void {
  line(rgba, width, height, rect.x0, rect.y0, rect.x1 - 1, rect.y0, color);
  line(rgba, width, height, rect.x0, rect.y1 - 1, rect.x1 - 1, rect.y1 - 1, color);
  line(rgba, width, height, rect.x0, rect.y0, rect.x0, rect.y1 - 1, color);
  line(rgba, width, height, rect.x1 - 1, rect.y0, rect.x1 - 1, rect.y1 - 1, color);
}

function scaleFrame(frame: { width: number; height: number; rgba: Uint8Array | Uint8ClampedArray }, scale: number): Uint8Array {
  const width = frame.width * scale;
  const height = frame.height * scale;
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < frame.height; y += 1) {
    for (let x = 0; x < frame.width; x += 1) {
      const source = (y * frame.width + x) * 4;
      for (let oy = 0; oy < scale; oy += 1) {
        for (let ox = 0; ox < scale; ox += 1) {
          const target = ((y * scale + oy) * width + x * scale + ox) * 4;
          rgba[target] = frame.rgba[source];
          rgba[target + 1] = frame.rgba[source + 1];
          rgba[target + 2] = frame.rgba[source + 2];
          rgba[target + 3] = frame.rgba[source + 3];
        }
      }
    }
  }
  return rgba;
}

function blitScaled(target: Uint8Array, targetWidth: number, frame: PixelFrame, scale: number, offsetX: number, offsetY: number): void {
  for (let y = 0; y < frame.height * scale; y += 1) {
    for (let x = 0; x < frame.width * scale; x += 1) {
      const source = (Math.floor(y / scale) * frame.width + Math.floor(x / scale)) * 4;
      const targetOffset = ((offsetY + y) * targetWidth + offsetX + x) * 4;
      target[targetOffset] = frame.rgba[source];
      target[targetOffset + 1] = frame.rgba[source + 1];
      target[targetOffset + 2] = frame.rgba[source + 2];
      target[targetOffset + 3] = frame.rgba[source + 3];
    }
  }
}

function compile(bundle: CharacterBundle, facing: DirectionId, hideEquipment: boolean): PixelCharacter {
  try {
    return compilePixelCharacter(bundle, { facing, hideEquipment });
  } catch (error) {
    if (error instanceof PixelCompileError) invalid('bundle cannot be compiled for preview', error.issues);
    throw error;
  }
}

function firstFrame(character: PixelCharacter, actionId: string, frameIndex: number): PixelFrame {
  const frames = character.frames[actionId];
  if (!frames || frames.length === 0) invalid(`action "${actionId}" has no compiled frames`);
  if (!Number.isSafeInteger(frameIndex) || frameIndex < 0 || frameIndex >= frames.length) {
    invalid(`frame ${String(frameIndex)} is out of range for action "${actionId}"`);
  }
  return frames[frameIndex];
}

function drawOverlays(
  rgba: Uint8Array,
  width: number,
  height: number,
  manifest: PreviewResult['manifest'],
  options: PreviewOptions,
  offsetX = 0,
  offsetY = 0,
): void {
  const overlays = options.overlays ?? {};
  if (overlays.ground) line(rgba, width, height, 0, offsetY + manifest.cellMap.groundY * manifest.scale, width - 1, offsetY + manifest.cellMap.groundY * manifest.scale, MAGENTA);
  if (overlays.center) line(rgba, width, height, offsetX + manifest.cellMap.origin.x * manifest.scale, 0, offsetX + manifest.cellMap.origin.x * manifest.scale, height - 1, CYAN);
  if (overlays.sockets) for (const point of Object.values(manifest.socketsScreenPx)) cross(rgba, width, height, offsetX + point.x, offsetY + point.y, YELLOW);
  if (overlays.anchors) for (const point of Object.values(manifest.partAnchorPx)) cross(rgba, width, height, offsetX + point.x, offsetY + point.y, RED);
  if (overlays.volumes) {
    for (const volume of manifest.volumesScreenRects) {
      const color = volume.kind === 'hitbox' ? RED : volume.kind === 'hurtbox' ? BLUE : MAGENTA;
      outline(rgba, width, height, { x0: volume.rect.x0 + offsetX, y0: volume.rect.y0 + offsetY, x1: volume.rect.x1 + offsetX, y1: volume.rect.y1 + offsetY }, color);
    }
  }
}

function partAligned(
  bundle: CharacterBundle,
  revision: number,
  options: PreviewOptions,
  facing: DirectionId,
  actionId: string,
  frameIndex: number,
  scale: number,
): PreviewResult {
  const partId = options.partId;
  if (!partId) invalid('part_aligned requires partId');
  const part = bundle.parts[partId];
  if (!part) invalid(`part "${partId}" is not declared`);
  const ghost = structuredClone(bundle);
  const target = structuredClone(bundle);
  for (const projected of [ghost, target]) {
    for (const slot of Object.values(projected.rig.slots)) delete slot.required;
  }
  delete ghost.equipment[part.slot];
  target.equipment = { [part.slot]: partId };
  const ghostCharacter = compile(ghost, facing, false);
  const targetCharacter = compile(target, facing, false);
  const ghostFrame = firstFrame(ghostCharacter, actionId, frameIndex);
  const targetFrame = firstFrame(targetCharacter, actionId, frameIndex);
  const cellWidth = targetFrame.width;
  const cellHeight = targetFrame.height;
  const width = cellWidth * scale;
  const height = cellHeight * scale;
  if (width > 4096 || height > 4096) invalid('preview canvas side exceeds 4096 pixels');
  const composite = new Uint8Array(cellWidth * cellHeight * 4);
  for (let index = 0; index < cellWidth * cellHeight; index += 1) {
    const offset = index * 4;
    const source = targetFrame.rgba[offset + 3] > 0 ? targetFrame.rgba : ghostFrame.rgba;
    composite[offset] = source[offset];
    composite[offset + 1] = source[offset + 1];
    composite[offset + 2] = source[offset + 2];
    composite[offset + 3] = source === targetFrame.rgba ? source[offset + 3] : Math.round(source[offset + 3] * 0.3);
  }
  const scaled = scaleFrame({ ...targetFrame, rgba: composite }, scale);
  const manifest = buildManifest({
    bundle: { ...bundle, equipment: target.equipment },
    revision,
    mode: 'part_aligned',
    scale,
    width,
    height,
    actionId,
    frameIndex,
    facing,
    frame: targetFrame,
    frameRgba: composite,
    hideEquipment: false,
    partId,
  });
  for (let x = 0; x < width; x += scale) line(scaled, width, height, x, 0, x, Math.min(3, height - 1), MAGENTA);
  for (let y = 0; y < height; y += scale) line(scaled, width, height, 0, y, Math.min(3, width - 1), y, MAGENTA);
  const anchor = manifest.partAnchorPx[partId];
  if (anchor) {
    const x0 = anchor.cell[0] * scale;
    const y0 = anchor.cell[1] * scale;
    const centerX = x0 + Math.floor(scale / 2);
    const centerY = y0 + Math.floor(scale / 2);
    line(scaled, width, height, x0, centerY, x0 + scale - 1, centerY, RED);
    line(scaled, width, height, centerX, y0, centerX, y0 + scale - 1, RED);
  }
  return { png: encodePng(width, height, scaled), width, height, manifest };
}

export function renderWorkspacePreview(bundle: CharacterBundle, revision: number, options: PreviewOptions): PreviewResult {
  if (options.mode !== 'single' && options.mode !== 'part_aligned' && options.mode !== 'inspect') invalid('unknown preview mode');
  const scale = options.scale ?? (options.mode === 'single' ? 4 : options.mode === 'part_aligned' ? 8 : 1);
  if (!Number.isInteger(scale) || scale < 1 || scale > 16) invalid('scale must be an integer from 1 to 16');
  const facing = options.facing ?? bundle.rig.facing.canonicalDirection;
  if (!DIRECTIONS.includes(facing)) invalid('unknown facing');
  if (options.partId !== undefined && !Object.hasOwn(bundle.parts, options.partId)) invalid(`part "${options.partId}" is not declared`);
  const actionId = options.actionId ?? Object.keys(bundle.actions).sort()[0];
  if (!actionId || !Object.hasOwn(bundle.actions, actionId)) invalid('unknown or missing action');
  const frameIndex = options.frameIndex ?? 0;
  const hideEquipment = options.hideEquipment === true;
  const rig2d = bundle.rig.extensions?.['pxs.rig2d'] as { defaultProjection: { cellWidth: number; cellHeight: number }; facingMirrors?: Partial<Record<DirectionId, boolean>> } | undefined;
  if (!rig2d) invalid('bundle has no pxs.rig2d projection');
  const projection = rig2d.defaultProjection;

  if (options.mode === 'part_aligned') {
    return partAligned(bundle, revision, options, facing, actionId, frameIndex, scale);
  }

  const character = compile(bundle, facing, hideEquipment);
  if (options.mode === 'single') {
    const frame = firstFrame(character, actionId, frameIndex);
    const width = frame.width * scale;
    const height = frame.height * scale;
    if (width > 4096 || height > 4096) invalid('preview canvas side exceeds 4096 pixels');
    const rgba = scaleFrame(frame, scale);
    const manifest = buildManifest({
      bundle,
      revision,
      mode: 'single',
      scale,
      width,
      height,
      actionId,
      frameIndex,
      facing,
      frame,
      frameRgba: frame.rgba,
      hideEquipment,
      ...(options.partId === undefined ? {} : { partId: options.partId }),
    });
    drawOverlays(rgba, width, height, manifest, options);
    return { png: encodePng(width, height, rgba), width, height, manifest };
  }

  const actionIds = Object.keys(character.frames).sort();
  const maxFrames = Math.max(...actionIds.map((id) => character.frames[id].length));
  const width = maxFrames * projection.cellWidth * scale;
  const height = actionIds.length * projection.cellHeight * scale;
  if (width < 1 || height < 1 || width > 4096 || height > 4096) invalid('inspect canvas is empty or exceeds 4096 pixels');
  const rgba = new Uint8Array(width * height * 4);
  const inspectFrames: Record<string, Array<{ x: number; y: number }>> = {};
  for (let row = 0; row < actionIds.length; row += 1) {
    const id = actionIds[row];
    inspectFrames[id] = [];
    for (let frame = 0; frame < character.frames[id].length; frame += 1) {
      const x = frame * projection.cellWidth;
      const y = row * projection.cellHeight;
      inspectFrames[id].push({ x, y });
      blitScaled(rgba, width, character.frames[id][frame], scale, x * scale, y * scale);
    }
  }
  const first = firstFrame(character, actionIds[0], 0);
  const manifest = buildManifest({
    bundle,
    revision,
    mode: 'inspect',
    scale,
    width,
    height,
    actionId: actionIds[0],
    frameIndex: 0,
    facing,
    frame: first,
    frameRgba: first.rgba,
    hideEquipment,
    inspectFrames,
  });
  drawOverlays(rgba, width, height, manifest, options);
  return { png: encodePng(width, height, rgba), width, height, manifest };
}
