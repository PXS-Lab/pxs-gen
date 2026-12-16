import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join } from 'node:path';

import { canonicalStringify } from '@pxs-gen/protocol';
import type { DirectionId, PartAsset, RGBA } from '@pxs-gen/protocol';
import { BtError, simulateBehaviorTree } from '@pxs-gen/runtime';
import type { BehaviorTreeSpec, WorldSensorSnapshot } from '@pxs-gen/runtime';
import { BakeryError, bakeCharacter, bakeWorkspaceFiles, composeProceduralMotion, validateBakeSpec, type MotionSpec } from '@pxs-gen/bakery';
import { AsepriteError, CraftError, ImportError, exportBundleAseprite, type CraftTier, type ImportColorMode } from '@pxs-gen/craft';
import { CharacterWorkspace, WorkspaceError, writeBuild } from '@pxs-gen/workspace';
import type { ClipFrameOp, ConceptImportOptions, MutateOptions, PreviewOptions, RegionPatch } from '@pxs-gen/workspace';

export interface Tool {
  name: string;
  description: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, { type: string }>;
    required: string[];
    additionalProperties: boolean;
  };
}

class ToolError extends Error {
  readonly code: string;
  readonly details: unknown;

  constructor(code: string, message: string, details: unknown = null) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

const workspaceProperty = { type: 'string', description: 'Absolute workspace directory path' };
const DIRECTIONS: readonly DirectionId[] = ['e', 'w', 'n', 's', 'ne', 'nw', 'se', 'sw'];
const mutationProperties = {
  expectedRevision: { type: 'integer', description: 'Revision that must still be current' },
  dryRun: { type: 'boolean', description: 'Compute the mutation without writing files' },
};
const patchProperties = {
  row: { type: 'integer' },
  col: { type: 'integer' },
  rows: { type: 'array', items: { type: 'string' }, minItems: 1 },
  boundsMode: { type: 'string', enum: ['strict', 'clip'], default: 'strict' },
  variant: { type: 'string' },
  anchorDelta: {
    type: 'object', properties: { x: { type: 'integer' }, y: { type: 'integer' } },
    required: ['x', 'y'], additionalProperties: false,
  },
};

function tool(name: string, description: string, properties: Record<string, unknown>, required: string[]): Tool {
  return {
    name, description,
    inputSchema: {
      type: 'object', properties: { workspace: workspaceProperty, ...properties },
      required: ['workspace', ...required], additionalProperties: false,
    },
  };
}

export const TOOLS: Tool[] = [
  tool('pxs_workspace_open', 'Open a workspace and report its revision, content ids and diagnostics.', {}, []),
  tool('pxs_upsert_part', 'Create or replace a part asset.', { ...mutationProperties, part: { type: 'object' } }, ['part']),
  tool('pxs_patch_part_region', 'Patch grid cells, optionally moving the anchor in the same commit.', {
    ...mutationProperties, partId: { type: 'string' }, patch: { type: 'object', properties: patchProperties, required: ['row', 'col', 'rows'] },
  }, ['partId', 'patch']),
  tool('pxs_patch_part_anchor', 'Add an offset to the base or variant anchor.', {
    ...mutationProperties, partId: { type: 'string' }, x: { type: 'number' }, y: { type: 'number' }, variant: { type: 'string' },
  }, ['partId', 'x', 'y']),
  tool('pxs_patch_clip', 'Insert, delete, reorder or retime a clip frame.', {
    ...mutationProperties, clipId: { type: 'string' }, op: { type: 'object' },
  }, ['clipId', 'op']),
  tool('pxs_import_png', 'Replace a part grid from an RGBA/RGB PNG file in exact or concept mode.', {
    ...mutationProperties, partId: { type: 'string' }, file: { type: 'string' },
    mode: { type: 'string', enum: ['exact', 'concept'], default: 'exact' },
    targetSize: { type: 'integer', enum: [48, 72, 128, 256] },
    allowedSlots: { type: 'array', items: { type: 'string' } },
    colorMode: { type: 'string', enum: ['palette', 'adaptive'], default: 'adaptive' },
    craft: { type: 'boolean', default: true },
    symbols: { type: 'object' },
  }, ['partId', 'file']),
  tool('pxs_export_aseprite', 'Export one action clip as a deterministic .aseprite file and return its bytes and sha256.', {
    out: { type: 'string' }, actionId: { type: 'string' }, facing: { type: 'string', enum: ['e', 'w', 'n', 's', 'ne', 'nw', 'se', 'sw'] },
  }, ['out', 'actionId']),
  tool('pxs_import_aseprite', 'Import a .aseprite file into the workspace parts, clips, actions and palette.', {
    ...mutationProperties, file: { type: 'string' }, mode: { type: 'string', enum: ['append', 'replace'], default: 'replace' },
  }, ['file']),
  tool('pxs_bake_character', 'Bake a parametric structural under-drawing/multi-pose rig into a new workspace (not finished hero pixels).', {
    spec: { type: 'object' },
    facing: { type: 'string', enum: ['4dir', '8dir'] },
    craft: { type: 'boolean', default: true },
  }, ['spec']),
  tool('pxs_compose_motion', 'Compose procedural motion arcs, slash-arc VFX and hitstop/shake event metadata into an action.', {
    ...mutationProperties, spec: { type: 'object' },
  }, ['spec']),
  tool('pxs_set_tree', 'Validate and write bt.json.', { ...mutationProperties, tree: { type: 'object' } }, ['tree']),
  tool('pxs_validate', 'Validate the bundle and optional behavior tree.', { strict: { type: 'boolean' }, craft: { type: 'boolean' } }, []),
  tool('pxs_audit_craft', 'Audit bundle craft gates deterministically.', { strict: { type: 'boolean' } }, []),
  tool('pxs_render_preview', 'Render a PNG and Spatial Manifest without changing the revision.', {
    mode: { type: 'string', enum: ['single', 'part_aligned', 'inspect'] },
    out: { type: 'string', description: 'Output PNG path; defaults to .pxs-gen/previews/<mode>-r<revision>.png' },
    partId: { type: 'string' }, actionId: { type: 'string' }, frameIndex: { type: 'integer' },
    scale: { type: 'number' }, facing: { type: 'string' }, hideEquipment: { type: 'boolean' },
    overlays: {
      type: 'object',
      properties: Object.fromEntries(['ground', 'center', 'sockets', 'anchors', 'volumes'].map((name) => [name, { type: 'boolean' }])),
      additionalProperties: false,
    },
  }, ['mode']),
  tool('pxs_build', 'Write source and baked build JSON files.', { out: { type: 'string' } }, ['out']),
  tool('pxs_checkpoint', 'Snapshot all tracked workspace files.', { ...mutationProperties, name: { type: 'string' } }, []),
  tool('pxs_undo', 'Restore the latest or a named checkpoint as a new revision.', {
    ...mutationProperties, checkpointId: { type: 'string' },
  }, []),
  tool('pxs_simulate', 'Run the deterministic behavior-tree simulator from the workspace bundle and bt.json.', {
    ticks: { type: 'integer', minimum: 1, maximum: 1_000_000 }, seed: { type: 'number' },
    strict: { type: 'boolean' }, sensorsFile: { type: 'string' },
  }, ['ticks', 'seed']),
];

function record(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new ToolError('INPUT_INVALID', `${label} must be an object`);
  }
  return value as Record<string, unknown>;
}

function text(args: Record<string, unknown>, key: string): string {
  const value = args[key];
  if (typeof value !== 'string' || value.length === 0) throw new ToolError('INPUT_INVALID', `${key} must be a non-empty string`);
  return value;
}

function number(args: Record<string, unknown>, key: string): number {
  const value = args[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new ToolError('INPUT_INVALID', `${key} must be a finite number`);
  return value;
}

function optionalNumber(args: Record<string, unknown>, key: string): number | undefined {
  const value = args[key];
  if (value === undefined) return undefined;
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new ToolError('INPUT_INVALID', `${key} must be a finite number`);
  return value;
}

function optionalBoolean(args: Record<string, unknown>, key: string): boolean | undefined {
  const value = args[key];
  if (value === undefined) return undefined;
  if (typeof value !== 'boolean') throw new ToolError('INPUT_INVALID', `${key} must be a boolean`);
  return value;
}

function mutationOptions(args: Record<string, unknown>): MutateOptions {
  const expectedRevision = optionalNumber(args, 'expectedRevision');
  if (expectedRevision !== undefined && !Number.isSafeInteger(expectedRevision)) {
    throw new ToolError('INPUT_INVALID', 'expectedRevision must be a safe integer');
  }
  return { expectedRevision, dryRun: optionalBoolean(args, 'dryRun') };
}

async function readInputFile(path: string, label: string): Promise<string> {
  try {
    return await readFile(path, 'utf8');
  } catch (error) {
    throw new ToolError('INPUT_INVALID', `cannot read ${label} file "${path}"`, {
      path, cause: error instanceof Error ? error.message : String(error),
    });
  }
}

async function readJsonFile(path: string, label: string): Promise<unknown> {
  const content = await readInputFile(path, label);
  try {
    return JSON.parse(content) as unknown;
  } catch (error) {
    throw new ToolError('INPUT_INVALID', `malformed JSON in ${label} file "${path}"`, {
      path, cause: error instanceof Error ? error.message : String(error),
    });
  }
}

function isScalar(value: unknown): boolean {
  return value === null || typeof value === 'string' || typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value));
}

function sensorLog(value: unknown): WorldSensorSnapshot[] {
  if (!Array.isArray(value)) throw new ToolError('INPUT_INVALID', 'sensors file must contain a JSON array');
  return value.map((entry, index) => {
    const snapshot = record(entry, `sensors[${index}]`);
    const sensors = record(snapshot.sensors, `sensors[${index}].sensors`);
    if (!Object.values(sensors).every(isScalar)) {
      throw new ToolError('INPUT_INVALID', `sensors[${index}] must contain a scalar sensors object`, { index });
    }
    return snapshot as unknown as WorldSensorSnapshot;
  });
}

function previewOptions(args: Record<string, unknown>, revision: number): { options: PreviewOptions; out: string } {
  const mode = text(args, 'mode');
  if (mode !== 'single' && mode !== 'part_aligned' && mode !== 'inspect') {
    throw new ToolError('INPUT_INVALID', 'mode must be single, part_aligned or inspect');
  }
  const overlays = args.overlays === undefined ? undefined : record(args.overlays, 'overlays');
  const options: PreviewOptions = {
    mode,
    partId: args.partId === undefined ? undefined : text(args, 'partId'),
    actionId: args.actionId === undefined ? undefined : text(args, 'actionId'),
    frameIndex: optionalNumber(args, 'frameIndex'),
    scale: optionalNumber(args, 'scale'),
    facing: args.facing === undefined ? undefined : text(args, 'facing') as DirectionId,
    hideEquipment: optionalBoolean(args, 'hideEquipment'),
    overlays: overlays === undefined ? undefined : Object.fromEntries(
      Object.entries(overlays).map(([key, value]) => [key, optionalBoolean(overlays, key)]),
    ),
  };
  return { options, out: args.out === undefined ? join('.pxs-gen', 'previews', `${mode}-r${String(revision)}.png`) : text(args, 'out') };
}

async function bakeCharacterTool(args: Record<string, unknown>, workspacePath: string): Promise<unknown> {
  for (const key of Object.keys(args)) {
    if (key !== 'workspace' && key !== 'spec' && key !== 'facing' && key !== 'craft') {
      throw new ToolError('PATCH_SHAPE', `unknown pxs_bake_character field "${key}"`);
    }
  }
  const rawSpec = record(args.spec, 'spec');
  const facing = args.facing === undefined ? undefined : text(args, 'facing');
  if (facing !== undefined && facing !== '4dir' && facing !== '8dir') {
    throw new ToolError('BAKE_INPUT_INVALID', 'facing must be 4dir or 8dir');
  }
  const craft = optionalBoolean(args, 'craft') ?? true;
  const spec = validateBakeSpec({ ...rawSpec, ...(facing === undefined ? {} : { facing }) });
  const baked = bakeCharacter(spec, { craft });
  const workspace = await CharacterWorkspace.create(workspacePath, bakeWorkspaceFiles(baked, spec));
  return {
    revision: workspace.revision,
    hash: baked.hash,
    timingMs: baked.timingMs,
    craft: baked.craft,
    cel: baked.cel,
  };
}

export async function callTool(name: string, rawArguments: unknown): Promise<unknown> {
  const definition = TOOLS.find((entry) => entry.name === name);
  if (definition === undefined) throw new ToolError('METHOD_NOT_FOUND', `Unknown tool: ${name}`);
  const args = record(rawArguments, `${name} arguments`);
  const workspacePath = text(args, 'workspace');
  if (!isAbsolute(workspacePath)) throw new ToolError('INPUT_INVALID', 'workspace must be an absolute path');
  if (name === 'pxs_bake_character') return bakeCharacterTool(args, workspacePath);
  const workspace = await CharacterWorkspace.open(workspacePath);

  switch (name) {
    case 'pxs_workspace_open': {
      const bundle = workspace.readBundle();
      const diagnostics = workspace.validate().issues;
      return {
        revision: workspace.revision, characterId: bundle.id,
        partIds: Object.keys(bundle.parts).sort(), actionIds: Object.keys(bundle.actions).sort(),
        clipIds: Object.keys(bundle.clips ?? {}).sort(), hasBehaviorTree: workspace.tree !== null, diagnostics,
      };
    }
    case 'pxs_upsert_part':
      // Payload structure is owned by the kernel's mutation gate.
      return workspace.upsertPart(record(args.part, 'part') as unknown as PartAsset, mutationOptions(args));
    case 'pxs_patch_part_region': {
      const patch = record(args.patch, 'patch');
      const boundsMode = patch.boundsMode ?? 'strict';
      if (boundsMode !== 'strict' && boundsMode !== 'clip') throw new ToolError('INPUT_INVALID', 'patch.boundsMode must be strict or clip');
      const anchorDelta = patch.anchorDelta === undefined ? undefined : record(patch.anchorDelta, 'patch.anchorDelta');
      const region: RegionPatch = {
        row: number(patch, 'row'), col: number(patch, 'col'),
        rows: Array.isArray(patch.rows) && patch.rows.every((row) => typeof row === 'string') ? patch.rows : [],
        boundsMode,
        variant: patch.variant === undefined ? undefined : text(patch, 'variant'),
        anchorDelta: anchorDelta === undefined ? undefined : { x: number(anchorDelta, 'x'), y: number(anchorDelta, 'y') },
      };
      return workspace.patchPartRegion(text(args, 'partId'), region, mutationOptions(args));
    }
    case 'pxs_patch_part_anchor':
      return workspace.patchPartAnchor(text(args, 'partId'), { x: number(args, 'x'), y: number(args, 'y') }, {
        ...mutationOptions(args), variant: args.variant === undefined ? undefined : text(args, 'variant'),
      });
    case 'pxs_patch_clip': {
      const op = record(args.op, 'op');
      if (typeof op.op !== 'string' || !['insert_frame', 'delete_frame', 'reorder_frame', 'set_duration', 'replace_frames'].includes(op.op)) {
        throw new ToolError('INPUT_INVALID', 'clip operation must have a supported op');
      }
      return workspace.patchClip(text(args, 'clipId'), op as unknown as ClipFrameOp, mutationOptions(args));
    }
    case 'pxs_export_aseprite': {
      for (const key of Object.keys(args)) {
        if (!['workspace', 'out', 'actionId', 'facing'].includes(key)) {
          throw new ToolError('PATCH_SHAPE', `unknown pxs_export_aseprite field "${key}"`);
        }
      }
      const out = text(args, 'out');
      const actionId = text(args, 'actionId');
      const facingText = args.facing === undefined ? undefined : text(args, 'facing');
      if (facingText !== undefined && !DIRECTIONS.includes(facingText as DirectionId)) {
        throw new ToolError('INPUT_INVALID', `unknown facing "${facingText}"`);
      }
      const bytes = exportBundleAseprite(workspace.readBundle(), { actionId, facing: facingText as DirectionId | undefined });
      const absoluteOut = isAbsolute(out) ? out : join(workspace.path, out);
      await mkdir(dirname(absoluteOut), { recursive: true });
      await writeFile(absoluteOut, bytes);
      return { bytes: Buffer.from(bytes).toString('base64'), sha256: createHash('sha256').update(bytes).digest('hex') };
    }
    case 'pxs_import_aseprite': {
      for (const key of Object.keys(args)) {
        if (!['workspace', 'expectedRevision', 'dryRun', 'file', 'mode'].includes(key)) {
          throw new ToolError('PATCH_SHAPE', `unknown pxs_import_aseprite field "${key}"`);
        }
      }
      const file = text(args, 'file');
      let bytes: Uint8Array;
      try {
        bytes = await readFile(file);
      } catch (error) {
        throw new ToolError('INPUT_INVALID', `cannot read Aseprite file "${file}"`, {
          file, cause: error instanceof Error ? error.message : String(error),
        });
      }
      const mode = args.mode === undefined ? 'replace' : text(args, 'mode');
      if (mode !== 'append' && mode !== 'replace') {
        throw new ToolError('INPUT_INVALID', 'mode must be append or replace');
      }
      return workspace.importAseprite(bytes, { ...mutationOptions(args), mode });
    }
    case 'pxs_import_png': {
      const importKeys: Record<string, true> = {
        workspace: true, expectedRevision: true, dryRun: true, partId: true, file: true,
        mode: true, targetSize: true, allowedSlots: true, colorMode: true, craft: true, symbols: true,
      };
      for (const key of Object.keys(args)) {
        if (!Object.hasOwn(importKeys, key)) throw new ToolError('PATCH_SHAPE', `unknown pxs_import_png field "${key}"`);
      }
      const file = text(args, 'file');
      let bytes: Uint8Array;
      try {
        bytes = await readFile(file);
      } catch (error) {
        throw new ToolError('INPUT_INVALID', `cannot read PNG file "${file}"`, {
          path: file, cause: error instanceof Error ? error.message : String(error),
        });
      }
      const rawSymbols = args.symbols === undefined ? undefined : record(args.symbols, 'symbols');
      if (rawSymbols !== undefined) {
        for (const [symbol, rgba] of Object.entries(rawSymbols)) {
          if (!Array.isArray(rgba) || rgba.length !== 4 || !rgba.every((channel) => Number.isInteger(channel) && channel >= 0 && channel <= 255)) {
            throw new ToolError('INPUT_INVALID', `symbol "${symbol}" must map to four RGBA bytes`);
          }
        }
      }
      const symbols = rawSymbols as Record<string, RGBA> | undefined;
      const rawMode = args.mode === undefined ? undefined : text(args, 'mode');
      if (rawMode !== undefined && rawMode !== 'exact' && rawMode !== 'concept') {
        throw new ToolError('INPUT_INVALID', 'mode must be exact or concept');
      }
      const targetSize = optionalNumber(args, 'targetSize');
      let allowedSlots: string[] | undefined;
      if (args.allowedSlots !== undefined) {
        if (!Array.isArray(args.allowedSlots) || !args.allowedSlots.every((slot) => typeof slot === 'string')) {
          throw new ToolError('INPUT_INVALID', 'allowedSlots must be an array of strings');
        }
        allowedSlots = [...args.allowedSlots];
      }
      const rawColorMode = args.colorMode === undefined ? undefined : text(args, 'colorMode');
      const craft = optionalBoolean(args, 'craft');
      const conceptOnly = targetSize !== undefined || allowedSlots !== undefined || rawColorMode !== undefined || craft !== undefined;
      if (rawMode !== 'concept' && conceptOnly) {
        throw new ToolError('INPUT_INVALID', 'concept fields require mode "concept"');
      }
      const concept: ConceptImportOptions | undefined = rawMode === 'concept'
        ? {
          targetSize: targetSize as CraftTier,
          allowedSlots,
          colorMode: rawColorMode as ImportColorMode | undefined,
          craft,
        }
        : undefined;
      return workspace.importPng(text(args, 'partId'), bytes, {
        ...mutationOptions(args), symbols, mode: rawMode, concept,
      });
    }
    case 'pxs_compose_motion': {
      for (const key of Object.keys(args)) {
        if (key !== 'workspace' && key !== 'spec' && key !== 'expectedRevision' && key !== 'dryRun') {
          throw new ToolError('PATCH_SHAPE', `unknown pxs_compose_motion field "${key}"`);
        }
      }
      const rawSpec = record(args.spec, 'spec');
      const bundle = workspace.readBundle();
      const projection = (bundle.rig.extensions?.['pxs.rig2d'] as {
        defaultProjection?: { pixelsPerUnit?: number };
      } | undefined)?.defaultProjection;
      const pixelsPerUnit = projection?.pixelsPerUnit;
      const patch = composeProceduralMotion(rawSpec as unknown as MotionSpec, {
        pixelsPerUnit: typeof pixelsPerUnit === 'number' ? pixelsPerUnit : Number.NaN,
        motionScale: bundle.rig.motionScale,
      });
      return workspace.patchComposeMotion(rawSpec.actionId as string, patch, mutationOptions(args));
    }
    case 'pxs_set_tree':
      return workspace.setTree(record(args.tree, 'tree') as unknown as BehaviorTreeSpec, mutationOptions(args));
    case 'pxs_validate':
      return workspace.validate({ strict: optionalBoolean(args, 'strict'), craft: optionalBoolean(args, 'craft') });
    case 'pxs_audit_craft': {
      if (optionalBoolean(args, 'strict') === true) {
        const validation = workspace.validate({ strict: true });
        if (!validation.ok) throw new WorkspaceError('VALIDATION_FAILED', 'workspace validation failed', { issues: validation.issues });
      }
      const audit = workspace.auditCraft();
      if (!audit.passed) throw new WorkspaceError('CRAFT_GATE_FAILED', 'craft audit failed', { audit });
      return audit;
    }
    case 'pxs_render_preview': {
      const { options, out } = previewOptions(args, workspace.revision);
      const preview = workspace.renderPreview(options);
      const absoluteOut = isAbsolute(out) ? out : join(workspace.path, out);
      await mkdir(dirname(absoluteOut), { recursive: true });
      await writeFile(absoluteOut, preview.png);
      return { manifest: preview.manifest, pngPath: absoluteOut };
    }
    case 'pxs_build':
      return writeBuild(workspace, text(args, 'out'));
    case 'pxs_checkpoint':
      return workspace.checkpoint(args.name === undefined ? undefined : text(args, 'name'), mutationOptions(args));
    case 'pxs_undo':
      return workspace.undo(args.checkpointId === undefined ? undefined : text(args, 'checkpointId'), mutationOptions(args));
    case 'pxs_simulate': {
      const sensorsFile = args.sensorsFile === undefined ? undefined : text(args, 'sensorsFile');
      return simulateBehaviorTree({
        bundle: workspace.readBundle(),
        tree: workspace.tree as BehaviorTreeSpec,
        ticks: number(args, 'ticks'), seed: number(args, 'seed'), mode: optionalBoolean(args, 'strict') === true ? 'strict' : 'lenient',
        sensorLog: sensorsFile === undefined ? undefined : sensorLog(await readJsonFile(sensorsFile, 'sensors')),
      });
    }
    default:
      throw new ToolError('METHOD_NOT_FOUND', `Unknown tool: ${name}`);
  }
}

export function toolFailure(error: unknown): { code: string; message: string; details: unknown } {
  if (error instanceof ToolError || error instanceof WorkspaceError || error instanceof BtError || error instanceof BakeryError || error instanceof AsepriteError || error instanceof CraftError || error instanceof ImportError) {
    return { code: error.code, message: error.message, details: 'details' in error ? error.details ?? null : null };
  }
  return { code: 'INTERNAL_ERROR', message: error instanceof Error ? error.message : String(error), details: null };
}

export function toolText(value: unknown): string {
  return canonicalStringify(value);
}
