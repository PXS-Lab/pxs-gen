import { compileV2Character } from '@pxs-gen/pixel';
import { V2ValidationError, type RGBA, type V2Bundle } from '@pxs-gen/protocol';

import {
  buildInspectManifest,
  buildManifest,
  occupiedRect,
  visibleParts,
  type PreviewOptions,
  type PreviewResult,
} from './manifest.ts';
import { encodePng } from './png.ts';
import { WorkspaceError } from './transaction.ts';

const MAGENTA: RGBA = [255, 0, 255, 255];
const CYAN: RGBA = [0, 255, 255, 255];
const RED: RGBA = [255, 0, 0, 255];
const MAX_CANVAS_SIDE = 4096;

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

function scaleFrame(rgba: Uint8ClampedArray | Uint8Array, sourceSize: number, scale: number): Uint8Array {
  const width = sourceSize * scale;
  const height = sourceSize * scale;
  const scaled = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const source = (Math.floor(y / scale) * sourceSize + Math.floor(x / scale)) * 4;
      const target = (y * width + x) * 4;
      scaled[target] = rgba[source];
      scaled[target + 1] = rgba[source + 1];
      scaled[target + 2] = rgba[source + 2];
      scaled[target + 3] = rgba[source + 3];
    }
  }
  return scaled;
}

function blurScaled(target: Uint8Array, targetWidth: number, frame: Uint8Array, scale: number, offsetX: number, offsetY: number): void {
  const size = 64 * scale;
  for (let y = 0; y < size; y += 1) {
    const start = ((offsetY + y) * targetWidth + offsetX) * 4;
    const sourceStart = y * size * 4;
    target.set(frame.subarray(sourceStart, sourceStart + size * 4), start);
  }
}

function drawOverlays(
  rgba: Uint8Array,
  width: number,
  height: number,
  manifest: PreviewResult['manifest'],
  options: PreviewOptions,
): void {
  const overlays = options.overlays ?? {};
  if (overlays.ground) {
    const y = manifest.groundY * manifest.scale;
    line(rgba, width, height, 0, y, width - 1, y, MAGENTA);
  }
  if (overlays.center) {
    const x = 32 * manifest.scale;
    line(rgba, width, height, x, 0, x, height - 1, CYAN);
  }
  if (overlays.anchors) {
    for (const point of Object.values(manifest.partAnchorPx)) {
      cross(rgba, width, height, point.x, point.y, RED);
    }
  }
}

function compile(bundle: V2Bundle, facing: 'e' | 'w', hideEquipment: boolean) {
  try {
    return compileV2Character(bundle, { facing, hideEquipment });
  } catch (error) {
    if (error instanceof V2ValidationError) invalid('bundle cannot be compiled for preview', error.issues);
    throw error;
  }
}

export function renderWorkspacePreview(bundle: V2Bundle, revision: number, options: PreviewOptions): PreviewResult {
  if (options.mode !== 'single' && options.mode !== 'inspect') invalid('unknown preview mode');
  const scale = options.scale ?? (options.mode === 'single' ? 4 : 1);
  if (!Number.isInteger(scale) || scale < 1 || scale > 16) invalid('scale must be an integer from 1 to 16');
  const facing = options.facing ?? 'e';
  if (facing !== 'e' && facing !== 'w') invalid('unknown facing');
  const hideEquipment = options.hideEquipment === true;
  const character = compile(bundle, facing, hideEquipment);
  const actionId = options.actionId ?? 'idle';
  if (!Object.hasOwn(character.frames, actionId)) invalid('unknown or missing action');

  if (options.mode === 'single') {
    const actionFrames = character.frames[actionId].frames;
    const frameIndex = options.frameIndex ?? 0;
    if (!Number.isSafeInteger(frameIndex) || frameIndex < 0 || frameIndex >= actionFrames.length) {
      invalid(`frame ${String(frameIndex)} is out of range for action "${actionId}"`);
    }
    if (options.partId !== undefined && !visibleParts(bundle, { actionId, hideEquipment }).some((entry) => entry.part.id === options.partId)) {
      invalid(`part "${options.partId}" is not visible for action "${actionId}"`);
    }
    const frame = actionFrames[frameIndex];
    const width = frame.width * scale;
    const height = frame.height * scale;
    if (width > MAX_CANVAS_SIDE || height > MAX_CANVAS_SIDE) invalid('preview canvas side exceeds 4096 pixels');
    const rgba = scaleFrame(frame.rgba, 64, scale);
    const elapsedMs = actionFrames.slice(0, frameIndex).reduce((sum, entry) => sum + entry.durationMs, 0);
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
      frameRgba: frame.rgba,
      hideEquipment,
      ...(options.partId === undefined ? {} : { partId: options.partId }),
      elapsedMs,
    });
    drawOverlays(rgba, width, height, manifest, options);
    return { png: encodePng(width, height, rgba), width, height, manifest };
  }

  const actionIds = Object.keys(character.frames).sort();
  const requestedPartId = options.partId;
  if (
    requestedPartId !== undefined &&
    !actionIds.some((id) =>
      visibleParts(bundle, { actionId: id, hideEquipment }).some((entry) => entry.part.id === requestedPartId))
  ) {
    invalid(`part "${requestedPartId}" is not visible in any rendered action`);
  }
  const maxFrames = Math.max(...actionIds.map((id) => character.frames[id].frames.length));
  const width = maxFrames * 64 * scale;
  const height = actionIds.length * 64 * scale;
  if (width < 1 || height < 1 || width > MAX_CANVAS_SIDE || height > MAX_CANVAS_SIDE) {
    invalid('inspect canvas is empty or exceeds 4096 pixels');
  }
  const rgba = new Uint8Array(width * height * 4);
  const inspectFrames: Record<string, Array<{ x: number; y: number }>> = {};
  let sheetX0 = Number.POSITIVE_INFINITY;
  let sheetY0 = Number.POSITIVE_INFINITY;
  let sheetX1 = Number.NEGATIVE_INFINITY;
  let sheetY1 = Number.NEGATIVE_INFINITY;
  for (let row = 0; row < actionIds.length; row += 1) {
    const id = actionIds[row];
    inspectFrames[id] = [];
    const frames = character.frames[id].frames;
    for (let frameIndex = 0; frameIndex < frames.length; frameIndex += 1) {
      const cellX = frameIndex * 64;
      const cellY = row * 64;
      inspectFrames[id].push({ x: cellX, y: cellY });
      const frameRgba = frames[frameIndex].rgba;
      const restored = occupiedRect(64, 64, frameRgba);
      if (restored !== null) {
        sheetX0 = Math.min(sheetX0, cellX + restored.x0);
        sheetY0 = Math.min(sheetY0, cellY + restored.y0);
        sheetX1 = Math.max(sheetX1, cellX + restored.x1);
        sheetY1 = Math.max(sheetY1, cellY + restored.y1);
      }
      const scaled = scaleFrame(frameRgba, 64, scale);
      blurScaled(rgba, width, scaled, scale, cellX * scale, cellY * scale);
    }
  }
  const sheetOccupied = Number.isFinite(sheetX0)
    ? { x0: sheetX0, y0: sheetY0, x1: sheetX1, y1: sheetY1 }
    : null;
  const manifest = buildInspectManifest({
    bundle,
    revision,
    scale,
    width,
    height,
    facing,
    hideEquipment,
    ...(options.partId === undefined ? {} : { partId: options.partId }),
    frames: inspectFrames,
    occupied: sheetOccupied,
  });
  drawOverlays(rgba, width, height, manifest, options);
  return { png: encodePng(width, height, rgba), width, height, manifest };
}
