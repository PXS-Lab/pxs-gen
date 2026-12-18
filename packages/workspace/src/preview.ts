import { compileV2Character } from '@pxs-gen/pixel';
import { V2ValidationError, type V2Bundle } from '@pxs-gen/protocol';

import { WorkspaceError } from './errors.ts';
import { buildManifest, type PreviewOptions, type PreviewResult } from './manifest.ts';
import { encodePng } from './png.ts';

function invalid(message: string, details?: unknown): never {
  throw new WorkspaceError('PREVIEW_INVALID', message, details);
}

function scaleFrame(rgba: Uint8ClampedArray | Uint8Array, sourceSize: number, scale: number): Uint8Array {
  const width = sourceSize * scale;
  const height = sourceSize * scale;
  const scaled = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const source = (Math.floor(y / scale) * sourceSize + Math.floor(x / scale)) * 4;
      const target = (y * width + x) * 4;
      scaled[target] = rgba[source]!;
      scaled[target + 1] = rgba[source + 1]!;
      scaled[target + 2] = rgba[source + 2]!;
      scaled[target + 3] = rgba[source + 3]!;
    }
  }
  return scaled;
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
  if (options.mode !== undefined && options.mode !== 'single') invalid('unknown preview mode');
  const scale = options.scale ?? 4;
  if (!Number.isInteger(scale) || scale < 1 || scale > 16) invalid('scale must be an integer from 1 to 16');
  const facing = options.facing ?? 'e';
  if (facing !== 'e' && facing !== 'w') invalid('unknown facing');
  const hideEquipment = options.hideEquipment === true;
  const character = compile(bundle, facing, hideEquipment);
  const actionId = options.actionId ?? 'idle';
  if (!Object.hasOwn(character.frames, actionId)) invalid('unknown or missing action');
  const actionFrames = character.frames[actionId].frames;
  const frameIndex = options.frameIndex ?? 0;
  if (!Number.isSafeInteger(frameIndex) || frameIndex < 0 || frameIndex >= actionFrames.length) {
    invalid(`frame ${String(frameIndex)} is out of range for action "${actionId}"`);
  }
  const frame = actionFrames[frameIndex]!;
  const width = frame.width * scale;
  const height = frame.height * scale;
  if (width > 4096 || height > 4096) invalid('preview canvas side exceeds 4096 pixels');
  const rgba = scaleFrame(frame.rgba, 64, scale);
  const elapsedMs = actionFrames.slice(0, frameIndex).reduce((sum, entry) => sum + entry.durationMs, 0);
  const manifest = buildManifest({
    revision,
    scale,
    width,
    height,
    actionId,
    frameIndex,
    facing,
    frameRgba: frame.rgba,
    elapsedMs,
  });
  return { png: encodePng(width, height, rgba), width, height, manifest };
}
