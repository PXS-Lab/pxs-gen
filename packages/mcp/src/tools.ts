import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join } from 'node:path';

import { canonicalStringify } from '@pxs-gen/protocol';
import { CharacterWorkspace, WorkspaceError, readTemplate, writeBuild } from '@pxs-gen/workspace';
import type { MutateOptions, PreviewOptions } from '@pxs-gen/workspace';

export interface Tool {
  name: string;
  description: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, { type: string; description?: string }>;
    required: string[];
    additionalProperties: boolean;
  };
}

export interface ToolDependencies {
  readTemplate?: (id: string) => Promise<Record<string, string>>;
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
const mutationProperties = {
  expectedRevision: { type: 'integer', description: 'Revision that must still be current' },
  dryRun: { type: 'boolean', description: 'Compute the mutation without writing files' },
};
const previewProperties = {
  mode: { type: 'string', enum: ['single', 'inspect'] },
  partId: { type: 'string' },
  actionId: { type: 'string' },
  frameIndex: { type: 'integer' },
  scale: { type: 'number' },
  facing: { type: 'string', enum: ['e', 'w'] },
  hideEquipment: { type: 'boolean' },
  overlays: {
    type: 'object',
    properties: {
      ground: { type: 'boolean' },
      center: { type: 'boolean' },
      anchors: { type: 'boolean' },
    },
    additionalProperties: false,
  },
};

function tool(name: string, description: string, properties: Record<string, unknown>, required: string[]): Tool {
  return {
    name, description,
    inputSchema: {
      type: 'object',
      properties: { workspace: workspaceProperty, ...properties } as unknown as Tool['inputSchema']['properties'],
      required: ['workspace', ...required],
      additionalProperties: false,
    },
  };
}

export const TOOLS: Tool[] = [
  tool('pxs_init', 'Create a workspace from a built-in template, filtering template files to character.json.', {
    template: { type: 'string', description: 'Built-in template id' },
  }, ['template']),
  tool('pxs_validate', 'Validate the workspace v2 character bundle.', {}, []),
  tool('pxs_render', 'Render a deterministic PNG preview and spatial manifest without changing the revision.', {
    ...previewProperties,
    out: { type: 'string', description: 'Output PNG path relative to the workspace or absolute' },
  }, ['mode']),
  tool('pxs_build', 'Write canonical source character.json and a deterministic v2 build artifact.', {
    out: { type: 'string', description: 'Output directory for character.json and character.build.json' },
  }, ['out']),
  tool('pxs_checkpoint', 'Snapshot tracked workspace files as a checkpoint.', {
    ...mutationProperties,
    name: { type: 'string' },
  }, []),
  tool('pxs_undo', 'Restore the latest or a named checkpoint as a new revision.', {
    ...mutationProperties,
    checkpointId: { type: 'string' },
  }, []),
  tool('pxs_preview', 'Compute a deterministic read-only preview PNG and spatial manifest.', previewProperties, ['mode']),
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

function previewOptions(args: Record<string, unknown>, revision: number): { options: PreviewOptions; out: string } {
  const mode = text(args, 'mode');
  if (mode !== 'single' && mode !== 'inspect') {
    throw new ToolError('INPUT_INVALID', 'mode must be single or inspect');
  }
  const rawFacing = args.facing === undefined ? undefined : text(args, 'facing');
  if (rawFacing !== undefined && rawFacing !== 'e' && rawFacing !== 'w') {
    throw new ToolError('INPUT_INVALID', 'facing must be e or w');
  }
  const rawOverlays = args.overlays === undefined ? undefined : record(args.overlays, 'overlays');
  if (rawOverlays !== undefined) {
    for (const key of Object.keys(rawOverlays)) {
      if (key !== 'ground' && key !== 'center' && key !== 'anchors') {
        throw new ToolError('INPUT_INVALID', `unknown overlay "${key}"`);
      }
    }
  }
  const options: PreviewOptions = {
    mode,
    partId: args.partId === undefined ? undefined : text(args, 'partId'),
    actionId: args.actionId === undefined ? undefined : text(args, 'actionId'),
    frameIndex: optionalNumber(args, 'frameIndex'),
    scale: optionalNumber(args, 'scale'),
    facing: rawFacing,
    hideEquipment: optionalBoolean(args, 'hideEquipment'),
    overlays: rawOverlays === undefined ? undefined : {
      ground: optionalBoolean(rawOverlays, 'ground'),
      center: optionalBoolean(rawOverlays, 'center'),
      anchors: optionalBoolean(rawOverlays, 'anchors'),
    },
  };
  const out = args.out === undefined ? join('.pxs-gen', 'previews', `${mode}-r${revision}.png`) : text(args, 'out');
  return { options, out };
}

async function initWorkspaceTool(
  args: Record<string, unknown>,
  workspacePath: string,
  dependencies: ToolDependencies,
): Promise<unknown> {
  const template = text(args, 'template');
  const files = await (dependencies.readTemplate ?? readTemplate)(template);
  const character = files['character.json'];
  const workspace = await CharacterWorkspace.create(
    workspacePath,
    character === undefined ? {} : { 'character.json': character },
    { checkpointName: 'init' },
  );
  return {
    path: workspace.path,
    template,
    revision: workspace.revision,
    checkpoints: workspace.listCheckpoints(),
  };
}

export async function callTool(
  name: string,
  rawArguments: unknown,
  dependencies: ToolDependencies = {},
): Promise<unknown> {
  const definition = TOOLS.find((entry) => entry.name === name);
  if (definition === undefined) throw new ToolError('METHOD_NOT_FOUND', `Unknown tool: ${name}`);
  const args = record(rawArguments, `${name} arguments`);
  for (const key of Object.keys(args)) {
    if (!Object.hasOwn(definition.inputSchema.properties, key)) {
      throw new ToolError('PATCH_SHAPE', `unknown ${name} field "${key}"`);
    }
  }
  for (const key of definition.inputSchema.required) {
    if (args[key] === undefined) throw new ToolError('INPUT_INVALID', `${name} requires ${key}`);
  }
  const workspacePath = text(args, 'workspace');
  if (!isAbsolute(workspacePath)) throw new ToolError('INPUT_INVALID', 'workspace must be an absolute path');
  if (name === 'pxs_init') return initWorkspaceTool(args, workspacePath, dependencies);
  const workspace = await CharacterWorkspace.open(workspacePath);

  switch (name) {
    case 'pxs_validate':
      return workspace.validate();
    case 'pxs_render': {
      const { options, out } = previewOptions(args, workspace.revision);
      const preview = workspace.renderPreview(options);
      const absoluteOut = isAbsolute(out) ? out : join(workspace.path, out);
      await mkdir(dirname(absoluteOut), { recursive: true });
      await writeFile(absoluteOut, preview.png);
      return { manifest: preview.manifest, pngPath: absoluteOut };
    }
    case 'pxs_preview': {
      const { options } = previewOptions(args, workspace.revision);
      const preview = workspace.renderPreview(options);
      return {
        width: preview.width,
        height: preview.height,
        manifest: preview.manifest,
        pngBase64: Buffer.from(preview.png).toString('base64'),
      };
    }
    case 'pxs_build':
      return writeBuild(workspace, text(args, 'out'));
    case 'pxs_checkpoint':
      return workspace.checkpoint(args.name === undefined ? undefined : text(args, 'name'), mutationOptions(args));
    case 'pxs_undo':
      return workspace.undo(args.checkpointId === undefined ? undefined : text(args, 'checkpointId'), mutationOptions(args));
    default:
      throw new ToolError('METHOD_NOT_FOUND', `Unknown tool: ${name}`);
  }
}

export function toolFailure(error: unknown): { code: string; message: string; details: unknown } {
  if (error instanceof ToolError || error instanceof WorkspaceError) {
    return { code: error.code, message: error.message, details: error.details ?? null };
  }
  return { code: 'INTERNAL_ERROR', message: error instanceof Error ? error.message : String(error), details: null };
}

export function toolText(value: unknown): string {
  return canonicalStringify(value);
}
