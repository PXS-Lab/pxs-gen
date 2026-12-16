import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { canonicalStringify, type V2Bundle } from '@pxs-gen/protocol';
import { compileV2Character, diagnoseV2Character } from '@pxs-gen/pixel';
import type { StructuralDiagnostic, V2Character } from '@pxs-gen/pixel';

import { WorkspaceError } from './transaction.ts';

export interface BundleSource {
  readBundle(): V2Bundle;
}

export interface BuildFrame {
  actionId: string;
  frameIndex: number;
  width: 64;
  height: 64;
  durationMs: number;
  requestedPose: string;
  resolvedPose: string;
  rgba: string;
}

export interface BuildAction {
  loop: boolean;
  frames: BuildFrame[];
}

export interface BuildArtifact {
  schema: 'pxs-gen/build/2.0';
  baseId: string;
  actionLib: string;
  contentHash: string;
  canvas: 64;
  groundY: 50;
  facing: 'e' | 'w';
  hideEquipment: boolean;
  frames: Record<string, BuildAction>;
  diagnostics: readonly StructuralDiagnostic[];
}

export interface BuildOutputs {
  source: string;
  build: string;
}

function encodeRgba(rgba: Uint8ClampedArray | Uint8Array): string {
  return Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength).toString('base64');
}

function serializeCharacter(
  character: V2Character,
  facing: 'e' | 'w',
  hideEquipment: boolean,
): BuildArtifact {
  const frames: Record<string, BuildAction> = {};
  for (const [actionId, entry] of Object.entries(character.frames)) {
    frames[actionId] = {
      loop: entry.loop,
      frames: entry.frames.map((frame) => ({
        actionId: frame.actionId,
        frameIndex: frame.frameIndex,
        width: frame.width,
        height: frame.height,
        durationMs: frame.durationMs,
        requestedPose: frame.requestedPose,
        resolvedPose: frame.resolvedPose,
        rgba: encodeRgba(frame.rgba),
      })),
    };
  }
  return {
    schema: 'pxs-gen/build/2.0',
    baseId: character.baseId,
    actionLib: character.actionLib,
    contentHash: character.contentHash,
    canvas: character.canvas,
    groundY: character.groundY,
    facing,
    hideEquipment,
    frames,
    diagnostics: diagnoseV2Character(character),
  };
}

export async function writeBuild(workspace: BundleSource, outDir: string): Promise<BuildOutputs> {
  const bundle = workspace.readBundle();
  const facing: 'e' | 'w' = 'e';
  const hideEquipment = false;
  const character = compileV2Character(bundle, { facing, hideEquipment });
  const artifact = serializeCharacter(character, facing, hideEquipment);
  const source = join(outDir, 'character.json');
  const buildPath = join(outDir, 'character.build.json');
  await mkdir(outDir, { recursive: true });
  await writeFile(source, canonicalStringify(bundle), 'utf8');
  await writeFile(buildPath, canonicalStringify(artifact), 'utf8');
  return { source, build: buildPath };
}

const POSE_SET: Readonly<Record<string, true>> = {
  default: true,
  idle_a: true,
  idle_b: true,
  walk_a: true,
  pass_a: true,
  walk_b: true,
  pass_b: true,
  windup: true,
  strike: true,
  follow: true,
  thrust: true,
  guard_low: true,
  upward: true,
  back_swing: true,
};
const DIAGNOSTIC_CODES: Readonly<Record<string, true>> = {
  EDGE_OVERFLOW: true,
  ANCHOR_DRIFT: true,
  LAYER_CLIPPING: true,
  DETACHED_LIMB: true,
  POSE_MISSING: true,
  EMPTY_FRAME: true,
};

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidRgbaBase64(value: string): boolean {
  if (value.length % 4 !== 0) return false;
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) return false;
  const bytes = Buffer.from(value, 'base64');
  return bytes.length === 64 * 64 * 4;
}

export async function readBuild(path: string): Promise<BuildArtifact> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    throw new WorkspaceError('WORKSPACE_INVALID', `cannot read build "${path}"`, error);
  }
  try {
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error('build must be an object');
    const record = parsed as Record<string, unknown>;
    if (record.schema !== 'pxs-gen/build/2.0') throw new Error('unsupported build schema');
    if (typeof record.baseId !== 'string' || typeof record.actionLib !== 'string' || typeof record.contentHash !== 'string') {
      throw new Error('build metadata is malformed');
    }
    if (record.canvas !== 64 || record.groundY !== 50) throw new Error('build canvas metadata is malformed');
    if (record.facing !== 'e' && record.facing !== 'w') throw new Error('build facing is malformed');
    if (typeof record.hideEquipment !== 'boolean') throw new Error('build flags are malformed');
    if (typeof record.frames !== 'object' || record.frames === null || Array.isArray(record.frames)) {
      throw new Error('build frames are malformed');
    }
    const frames = record.frames as Record<string, unknown>;
    for (const [actionId, entry] of Object.entries(frames)) {
      if (!isPlainRecord(entry)) throw new Error(`action "${actionId}" is malformed`);
      const action = entry;
      if (typeof action.loop !== 'boolean' || !Array.isArray(action.frames)) throw new Error(`action "${actionId}" is malformed`);
      if (action.frames.length === 0 || action.frames.length > 256) throw new Error(`action "${actionId}" frames are malformed`);
      for (let index = 0; index < action.frames.length; index += 1) {
        const frame = action.frames[index];
        if (!isPlainRecord(frame)) throw new Error(`action "${actionId}" frame is malformed`);
        if (
          frame.actionId !== actionId ||
          frame.frameIndex !== index ||
          frame.width !== 64 ||
          frame.height !== 64 ||
          !Number.isSafeInteger(frame.durationMs) ||
          (frame.durationMs as number) < 1 ||
          (frame.durationMs as number) > 1000 ||
          typeof frame.requestedPose !== 'string' ||
          POSE_SET[frame.requestedPose] !== true ||
          typeof frame.resolvedPose !== 'string' ||
          POSE_SET[frame.resolvedPose] !== true ||
          typeof frame.rgba !== 'string' ||
          !isValidRgbaBase64(frame.rgba)
        ) {
          throw new Error(`action "${actionId}" frame ${String(index)} is malformed`);
        }
      }
    }
    if (!Array.isArray(record.diagnostics)) throw new Error('build diagnostics are malformed');
    for (let index = 0; index < record.diagnostics.length; index += 1) {
      const entry = record.diagnostics[index];
      if (!isPlainRecord(entry)) throw new Error(`diagnostic ${String(index)} is malformed`);
      const diagnosticActionId = entry.actionId;
      const diagnosticFrameIndex = entry.frameIndex;
      if (
        typeof entry.code !== 'string' ||
        DIAGNOSTIC_CODES[entry.code] !== true ||
        (entry.severity !== 'error' && entry.severity !== 'warning') ||
        typeof diagnosticActionId !== 'string' ||
        !Number.isSafeInteger(diagnosticFrameIndex) ||
        (diagnosticFrameIndex as number) < 0 ||
        typeof entry.path !== 'string' ||
        !isPlainRecord(entry.details)
      ) {
        throw new Error(`diagnostic ${String(index)} is malformed`);
      }
      const action = frames[diagnosticActionId];
      if (!isPlainRecord(action) || !Array.isArray(action.frames) || (diagnosticFrameIndex as number) >= action.frames.length) {
        throw new Error(`diagnostic ${String(index)} references an unknown frame`);
      }
    }
    return record as unknown as BuildArtifact;
  } catch (error) {
    throw new WorkspaceError('WORKSPACE_INVALID', `invalid build "${path}"`, error);
  }
}
