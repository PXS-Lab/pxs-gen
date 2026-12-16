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
    for (const [actionId, entry] of Object.entries(record.frames as Record<string, unknown>)) {
      if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) throw new Error(`action "${actionId}" is malformed`);
      const action = entry as Record<string, unknown>;
      if (typeof action.loop !== 'boolean' || !Array.isArray(action.frames)) throw new Error(`action "${actionId}" is malformed`);
      for (const frame of action.frames) {
        if (typeof frame !== 'object' || frame === null || Array.isArray(frame)) throw new Error(`action "${actionId}" frame is malformed`);
        const value = frame as Record<string, unknown>;
        if (
          typeof value.actionId !== 'string' ||
          !Number.isInteger(value.frameIndex) ||
          value.width !== 64 ||
          value.height !== 64 ||
          typeof value.durationMs !== 'number' ||
          typeof value.requestedPose !== 'string' ||
          typeof value.resolvedPose !== 'string' ||
          typeof value.rgba !== 'string'
        ) {
          throw new Error(`action "${actionId}" frame is malformed`);
        }
      }
    }
    if (!Array.isArray(record.diagnostics)) throw new Error('build diagnostics are malformed');
    return record as unknown as BuildArtifact;
  } catch (error) {
    throw new WorkspaceError('WORKSPACE_INVALID', `invalid build "${path}"`, error);
  }
}
