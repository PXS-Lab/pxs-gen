import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join } from 'node:path';

import { canonicalStringify } from '@pxs-gen/protocol';
import { CharacterWorkspace, WorkspaceError, readTemplate, writeBuild } from '@pxs-gen/workspace';

const DEFAULT_TEMPLATE = 'humanoid-64';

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
  tool('pxs_init', 'Create a workspace from the built-in humanoid-64 starter template using only character.json.', {
    template: { type: 'string', description: 'Built-in template id (default: humanoid-64)' },
  }, []),
  tool('pxs_validate', 'Validate the pxs-gen/2.0 character bundle; strict runs the compiler diagnostic gate.', {
    strict: { type: 'boolean', description: 'Report compiled 2.0 structural errors as a failed validation' },
  }, []),
  tool('pxs_render', 'Render one deterministic 64x64 action frame to a PNG file with its Spatial Manifest 2.0.', {
    action: { type: 'string', description: 'Action id from the locked action library or an extension' },
    frame: { type: 'integer', description: 'Zero-based frame index in the action' },
    out: { type: 'string', description: 'Output PNG path relative to the workspace or absolute' },
  }, ['action', 'frame', 'out']),
  tool('pxs_build', 'Write canonical source character.json and a deterministic pxs-gen/build/2.0 artifact.', {
    out: { type: 'string', description: 'Output directory for character.json and character.build.json' },
  }, ['out']),
  tool('pxs_checkpoint', 'Snapshot the workspace character.json as a named checkpoint.', {
    message: { type: 'string', description: 'Checkpoint message' },
  }, ['message']),
  tool('pxs_undo', 'Restore the latest or a named checkpoint as a new revision.', {
    checkpointId: { type: 'string', description: 'Checkpoint id; defaults to the latest checkpoint' },
  }, []),
  tool('pxs_preview', 'Compute a deterministic read-only frame preview PNG and Spatial Manifest 2.0 without writing files.', {
    action: { type: 'string', description: 'Action id (default: idle)' },
    frame: { type: 'integer', description: 'Zero-based frame index (default: 0)' },
  }, []),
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

function frameIndex(args: Record<string, unknown>, fallback?: number): number {
  const value = args.frame;
  if (value === undefined && fallback !== undefined) return fallback;
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new ToolError('INPUT_INVALID', 'frame must be a non-negative safe integer');
  }
  return value;
}

function strictFlag(args: Record<string, unknown>): boolean {
  const value = args.strict;
  if (value === undefined) return false;
  if (typeof value !== 'boolean') throw new ToolError('INPUT_INVALID', 'strict must be a boolean');
  return value;
}

async function initWorkspaceTool(
  args: Record<string, unknown>,
  workspacePath: string,
  dependencies: ToolDependencies,
): Promise<unknown> {
  const template = args.template === undefined ? DEFAULT_TEMPLATE : text(args, 'template');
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
  if (name === 'pxs_preview') {
    const workspace = await CharacterWorkspace.openReadOnly(workspacePath);
    const actionId = args.action === undefined ? 'idle' : text(args, 'action');
    const frame = frameIndex(args, 0);
    const preview = workspace.renderPreview({ mode: 'single', actionId, frameIndex: frame });
    return {
      width: preview.width,
      height: preview.height,
      manifest: preview.manifest,
      pngBase64: Buffer.from(preview.png).toString('base64'),
    };
  }
  const workspace = await CharacterWorkspace.open(workspacePath);

  switch (name) {
    case 'pxs_validate':
      return workspace.validate({ strict: strictFlag(args) });
    case 'pxs_render': {
      const actionId = text(args, 'action');
      const frame = frameIndex(args);
      const out = text(args, 'out');
      const preview = workspace.renderPreview({ mode: 'single', actionId, frameIndex: frame });
      const absoluteOut = isAbsolute(out) ? out : join(workspace.path, out);
      await mkdir(dirname(absoluteOut), { recursive: true });
      await writeFile(absoluteOut, preview.png);
      return { manifest: preview.manifest, pngPath: absoluteOut };
    }
    case 'pxs_build':
      return writeBuild(workspace, text(args, 'out'));
    case 'pxs_checkpoint':
      return workspace.checkpoint(text(args, 'message'));
    case 'pxs_undo':
      return workspace.undo(args.checkpointId === undefined ? undefined : text(args, 'checkpointId'));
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
