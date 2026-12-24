import { existsSync, readdirSync, readFileSync, realpathSync, statSync, type Dirent, type Stats } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import {
  DEFAULT_RIG_ID,
  RIG_SCHEMA,
  RIGS_MANIFEST_SCHEMA,
  loadRigSource,
  validateRigSourcePath,
  type RigLoadFailure,
  type RigLoadSuccess,
  type RigSourceErrorCode,
} from './rig-source.ts';
import { UI_RESOURCE_URIS } from './resources.ts';

export interface ToolDescriptor {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  _meta: Record<string, unknown>;
}

export interface ToolCallContext {
  workspaceRoot: string;
  pluginRoot: string;
  uiCapable?: boolean;
}

export interface ToolCallResult {
  content: Array<{ type: 'text'; text: string }>;
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}

interface BuiltinRigSummary {
  id: string;
  label: string;
  profile?: string;
  default?: boolean;
}

interface WorkspaceRigSummary {
  id: string;
  path: string;
  label?: string;
  schemaVersion: string;
  bytes: number;
}

const RIG_SCAN_EXTENSIONS = ['.json', '.rig.json', '.pxsrig'];
const DEFAULT_WORKSPACE_SCAN_DIRS = ['.pxs-gen', 'public/rigs', 'packages/workspace/rigs'];
const MAX_SCAN_DEPTH = 4;
const MAX_WORKSPACE_RIGS = 50;

const RIG_SOURCE_INPUT_SCHEMA = {
  type: 'object',
  properties: {
    path: {
      type: 'string',
      description: 'Workspace-relative path to a pxs-rig-character/1 rig file (.json, .rig.json, or .pxsrig).',
    },
    rigId: {
      type: 'string',
      description: 'Built-in demo rig id from packages/viewer/assets/rigs-manifest.json.',
    },
  },
  additionalProperties: false,
};

const STUDIO_META = {
  ui: { resourceUri: UI_RESOURCE_URIS.studio },
  'com.google.antigravity/ui': {
    entrypoints: [
      { type: 'aux_pane', title: 'PXS Studio' },
      { type: 'global', title: 'PXS Studio' },
    ],
  },
};

const FILE_VIEWER_META = {
  ui: { resourceUri: UI_RESOURCE_URIS.fileViewer },
  'com.google.antigravity/ui': {
    entrypoints: [{ type: 'file', title: 'PXS-Rig Viewer', extensions: ['.pxsrig'] }],
  },
};

export const TOOLS: ToolDescriptor[] = [
  {
    name: 'pxs_preview_rig',
    description:
      'Preview a PXS-Rig pixel character inline in chat with live Canvas 2D animation. Accepts a workspace rig path (.json, .rig.json, .pxsrig) or a built-in demo rigId (default side_chibi_64_mvp). Returns a concise text summary and lightweight structured metadata; the preview card fetches the full rig via pxs_read_rig.',
    inputSchema: RIG_SOURCE_INPUT_SCHEMA,
    _meta: { ui: { resourceUri: UI_RESOURCE_URIS.previewCard } },
  },
  {
    name: 'pxs_read_rig',
    description:
      'App-only helper that reads and validates a pxs-rig-character/1 rig bundle from a workspace path (.json, .rig.json, .pxsrig) or a built-in demo rigId. Returns a concise text summary; UI-capable peers (negotiated io.modelcontextprotocol/ui) also receive the full rig JSON in structuredContent.rig, while non-UI peers receive only the summary and lightweight metadata.',
    inputSchema: RIG_SOURCE_INPUT_SCHEMA,
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'pxs_open_studio',
    description:
      'Open PXS Studio in the side panel (aux_pane) or full page (global) to browse built-in demo rigs and workspace rigs with live Canvas 2D playback.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Optional workspace-relative rig file path to focus.' },
        dir: { type: 'string', description: 'Optional workspace-relative directory to scan for rigs.' },
      },
      additionalProperties: false,
    },
    _meta: STUDIO_META,
  },
  {
    name: 'pxs_view_rig_file',
    description: 'Open a .pxsrig character rig file in the PXS-Rig Viewer.',
    inputSchema: {
      type: 'object',
      properties: {
        file: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            resourceUri: { type: 'string' },
          },
          required: ['name', 'resourceUri'],
          additionalProperties: false,
        },
      },
      additionalProperties: false,
    },
    _meta: FILE_VIEWER_META,
  },
  {
    name: 'pxs_list_rigs',
    description:
      'App-only helper that lists built-in demo rigs and workspace rigs (optionally scanning a workspace-relative dir) for the studio library.',
    inputSchema: {
      type: 'object',
      properties: {
        dir: { type: 'string', description: 'Optional workspace-relative directory to scan for rigs.' },
      },
      additionalProperties: false,
    },
    _meta: { ui: { visibility: ['app'] } },
  },
];

function textResult(text: string, structuredContent: Record<string, unknown>): ToolCallResult {
  return { content: [{ type: 'text', text }], structuredContent };
}

function errorResult(code: RigSourceErrorCode | 'INVALID_INPUT', message: string): ToolCallResult {
  return {
    isError: true,
    content: [{ type: 'text', text: `ERROR ${code}: ${message}` }],
    structuredContent: { error: { code, message } },
  };
}

function asArgs(raw: unknown): Record<string, unknown> | null {
  if (raw === undefined || raw === null) return {};
  if (typeof raw !== 'object' || Array.isArray(raw)) return null;
  return raw as Record<string, unknown>;
}

function rejectUnknownArgs(args: Record<string, unknown>, allowed: string[]): ToolCallResult | null {
  const unknown = Object.keys(args).filter((key) => !allowed.includes(key));
  if (unknown.length > 0) {
    return errorResult('INVALID_INPUT', `unexpected argument "${unknown[0]}"`);
  }
  return null;
}

function validateStringArgs(args: Record<string, unknown>, keys: string[]): ToolCallResult | null {
  for (const key of keys) {
    if (args[key] !== undefined && typeof args[key] !== 'string') {
      return errorResult('INVALID_INPUT', `${key} must be a string`);
    }
  }
  return null;
}

function summarizeRig(rig: Record<string, unknown>, loaded: RigLoadSuccess): string {
  const actions = rig.actions && typeof rig.actions === 'object' ? Object.keys(rig.actions as Record<string, unknown>) : [];
  const viewport: Record<string, unknown> =
    rig.viewport && typeof rig.viewport === 'object' && !Array.isArray(rig.viewport) ? (rig.viewport as Record<string, unknown>) : {};
  const lines = [
    `PXS-Rig: ${loaded.source.id} (${loaded.schemaVersion})`,
    `Source: ${loaded.source.kind}${loaded.source.kind === 'path' ? ` (${loaded.source.path ?? loaded.source.id})` : ` (${loaded.source.id})`}`,
    `Profile: ${typeof rig.profile === 'string' ? rig.profile : 'unknown'} | Cell: ${typeof rig.cell === 'number' ? rig.cell : 'unknown'} | Viewport: ${typeof viewport.width === 'number' ? viewport.width : '?'}x${typeof viewport.height === 'number' ? viewport.height : '?'}`,
    `Actions (${actions.length}): ${actions.join(', ') || 'none'}`,
    `Bytes: ${loaded.bytes}`,
  ];
  if (loaded.source.label) lines.push(`Label: ${loaded.source.label}`);
  return lines.join('\n');
}

function loadRigArgs(args: Record<string, unknown>, ctx: ToolCallContext) {
  return loadRigSource({
    ...(args.path !== undefined ? { path: args.path as string } : {}),
    ...(args.rigId !== undefined ? { rigId: args.rigId as string } : {}),
    workspaceRoot: ctx.workspaceRoot,
    pluginRoot: ctx.pluginRoot,
  });
}

function callPreviewRig(args: Record<string, unknown>, ctx: ToolCallContext): ToolCallResult {
  const invalid = rejectUnknownArgs(args, ['path', 'rigId']);
  if (invalid) return invalid;
  const typeError = validateStringArgs(args, ['path', 'rigId']);
  if (typeError) return typeError;
  const loaded = loadRigArgs(args, ctx);
  if (!loaded.ok) return errorResult(loaded.code, loaded.message);
  const { rig } = loaded;
  const actions = rig.actions && typeof rig.actions === 'object' ? Object.keys(rig.actions as Record<string, unknown>) : [];
  return textResult(summarizeRig(rig, loaded), {
    rigId: loaded.source.id,
    schemaVersion: loaded.schemaVersion,
    profile: typeof rig.profile === 'string' ? rig.profile : null,
    cell: typeof rig.cell === 'number' ? rig.cell : null,
    viewport: rig.viewport ?? null,
    actions,
    bytes: loaded.bytes,
    source: loaded.source,
    resourceUri: UI_RESOURCE_URIS.previewCard,
    defaultRigId: DEFAULT_RIG_ID,
  });
}

function callReadRig(args: Record<string, unknown>, ctx: ToolCallContext): ToolCallResult {
  const invalid = rejectUnknownArgs(args, ['path', 'rigId']);
  if (invalid) return invalid;
  const typeError = validateStringArgs(args, ['path', 'rigId']);
  if (typeError) return typeError;
  const loaded = loadRigArgs(args, ctx);
  if (!loaded.ok) return errorResult(loaded.code, loaded.message);
  const includeRig = ctx.uiCapable === true;
  const summary = includeRig
    ? `${summarizeRig(loaded.rig, loaded)}\nFull rig JSON is in structuredContent.rig.`
    : `${summarizeRig(loaded.rig, loaded)}\nFull rig JSON is omitted for non-UI peers.`;
  return textResult(summary, {
    id: loaded.source.id,
    schemaVersion: loaded.schemaVersion,
    bytes: loaded.bytes,
    source: loaded.source,
    ...(includeRig ? { rig: loaded.rig } : {}),
  });
}

function isWithin(root: string, candidate: string): boolean {
  const rel = relative(root, candidate);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

function sourceFailure(code: RigSourceErrorCode, message: string): RigLoadFailure {
  return { ok: false, code, message };
}

function validateStudioArg(value: unknown, key: string, workspaceRoot: string): ToolCallResult | null {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return errorResult('INVALID_INPUT', `${key} must be a non-empty string`);
  }
  let failure: RigLoadFailure | null;
  try {
    failure = validateRigSourcePath(value, workspaceRoot);
  } catch {
    return errorResult('NOT_FOUND', 'workspace root does not exist');
  }
  return failure ? errorResult(failure.code, `${key}: ${failure.message}`) : null;
}

function listBuiltinRigs(pluginRoot: string): BuiltinRigSummary[] {
  const manifestPath = join(resolve(pluginRoot), 'packages', 'viewer', 'assets', 'rigs-manifest.json');
  let manifest: unknown;
  try {
    manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  } catch {
    return [];
  }
  if (manifest === null || typeof manifest !== 'object' || Array.isArray(manifest)) return [];
  const manifestObject = manifest as Record<string, unknown>;
  if (manifestObject.schemaVersion !== RIGS_MANIFEST_SCHEMA || !Array.isArray(manifestObject.rigs)) return [];
  const rigs: BuiltinRigSummary[] = [];
  for (const entry of manifestObject.rigs) {
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const candidate = entry as Record<string, unknown>;
    if (typeof candidate.id !== 'string' || candidate.id.length === 0) continue;
    rigs.push({
      id: candidate.id,
      label: typeof candidate.label === 'string' ? candidate.label : candidate.id,
      ...(typeof candidate.profile === 'string' ? { profile: candidate.profile } : {}),
      ...(candidate.default === true ? { default: true } : {}),
    });
  }
  return rigs;
}

function resolveWorkspaceDir(
  rawDir: string,
  workspaceRoot: string,
): { ok: true; root: string; dir: string } | RigLoadFailure {
  let realRoot: string;
  try {
    realRoot = realpathSync(workspaceRoot);
  } catch {
    return sourceFailure('NOT_FOUND', 'workspace root does not exist');
  }
  const lexicalRoot = resolve(workspaceRoot);
  const lexical = isAbsolute(rawDir) ? resolve(rawDir) : resolve(lexicalRoot, rawDir);
  if (!existsSync(lexical)) {
    return sourceFailure('NOT_FOUND', 'workspace rig directory not found');
  }
  let stat: Stats;
  try {
    stat = statSync(lexical);
  } catch {
    return sourceFailure('NOT_FOUND', 'workspace rig directory not found');
  }
  if (!stat.isDirectory()) {
    return sourceFailure('INVALID_INPUT', 'dir must be a directory');
  }
  let realDir: string;
  try {
    realDir = realpathSync(lexical);
  } catch {
    return sourceFailure('NOT_FOUND', 'workspace rig directory not found');
  }
  if (!isWithin(realRoot, realDir)) {
    const lexicalInside = isWithin(realRoot, lexical) || isWithin(lexicalRoot, lexical);
    return sourceFailure(
      lexicalInside ? 'SYMLINK_ESCAPE' : 'OUT_OF_BOUNDS',
      lexicalInside ? 'dir symlink escapes the workspace root' : 'dir escapes the workspace root',
    );
  }
  return { ok: true, root: realRoot, dir: realDir };
}

function scanWorkspaceRigs(scan: { root: string; dir: string }, workspaceRoot: string): WorkspaceRigSummary[] {
  const rigs: WorkspaceRigSummary[] = [];
  const pending: Array<{ dir: string; depth: number }> = [{ dir: scan.dir, depth: 0 }];
  while (pending.length > 0 && rigs.length < MAX_WORKSPACE_RIGS) {
    const current = pending.pop()!;
    let entries: Dirent[];
    try {
      entries = readdirSync(current.dir, { withFileTypes: true });
    } catch {
      continue;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (rigs.length >= MAX_WORKSPACE_RIGS) break;
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      const full = join(current.dir, entry.name);
      if (entry.isDirectory()) {
        if (current.depth < MAX_SCAN_DEPTH) pending.push({ dir: full, depth: current.depth + 1 });
        continue;
      }
      if (!entry.isFile() && !entry.isSymbolicLink()) continue;
      const lower = entry.name.toLowerCase();
      if (!RIG_SCAN_EXTENSIONS.some((extension) => lower.endsWith(extension))) continue;
      const relPath = relative(scan.root, full);
      if (relPath.length === 0 || relPath.startsWith('..') || isAbsolute(relPath)) continue;
      const loaded = loadRigSource({ path: relPath, workspaceRoot });
      // Invalid schema/JSON, oversize files, and escaping symlinks are skipped during scans.
      if (!loaded.ok) continue;
      rigs.push({
        id: loaded.source.id,
        path: relPath,
        schemaVersion: loaded.schemaVersion,
        bytes: loaded.bytes,
        ...(loaded.source.label ? { label: loaded.source.label } : {}),
      });
    }
  }
  rigs.sort((a, b) => a.path.localeCompare(b.path));
  return rigs;
}

function summarizeWorkspaceRig(loaded: RigLoadSuccess, path: string): WorkspaceRigSummary {
  return {
    id: loaded.source.id,
    path,
    schemaVersion: loaded.schemaVersion,
    bytes: loaded.bytes,
  };
}

function scanDefaultWorkspaceRigs(workspaceRoot: string): WorkspaceRigSummary[] {
  const rigs: WorkspaceRigSummary[] = [];
  const seenPaths = new Set<string>();
  const seenDirs = new Set<string>();
  for (const relDir of DEFAULT_WORKSPACE_SCAN_DIRS) {
    let resolved: { ok: true; root: string; dir: string } | RigLoadFailure;
    try {
      resolved = resolveWorkspaceDir(relDir, workspaceRoot);
    } catch {
      continue;
    }
    if (!resolved.ok || seenDirs.has(resolved.dir)) continue;
    seenDirs.add(resolved.dir);
    for (const rig of scanWorkspaceRigs({ root: resolved.root, dir: resolved.dir }, workspaceRoot)) {
      if (seenPaths.has(rig.path)) continue;
      seenPaths.add(rig.path);
      rigs.push(rig);
      if (rigs.length >= MAX_WORKSPACE_RIGS) break;
    }
  }
  rigs.sort((a, b) => a.path.localeCompare(b.path));
  return rigs;
}

function callOpenStudio(args: Record<string, unknown>, ctx: ToolCallContext): ToolCallResult {
  const invalid = rejectUnknownArgs(args, ['path', 'dir']);
  if (invalid) return invalid;
  const typeError = validateStringArgs(args, ['path', 'dir']);
  if (typeError) return typeError;
  let focus: WorkspaceRigSummary | null = null;
  if (typeof args.path === 'string') {
    const err = validateStudioArg(args.path, 'path', ctx.workspaceRoot);
    if (err) return err;
    const loaded = loadRigSource({ path: args.path, workspaceRoot: ctx.workspaceRoot });
    if (!loaded.ok) return errorResult(loaded.code, loaded.message);
    focus = summarizeWorkspaceRig(loaded, args.path);
  }
  let workspaceRigs: WorkspaceRigSummary[] = [];
  const explicitDir = typeof args.dir === 'string';
  if (explicitDir) {
    const err = validateStudioArg(args.dir, 'dir', ctx.workspaceRoot);
    if (err) return err;
    const resolved = resolveWorkspaceDir(args.dir as string, ctx.workspaceRoot);
    if (!resolved.ok) return errorResult(resolved.code, resolved.message);
    workspaceRigs = scanWorkspaceRigs({ root: resolved.root, dir: resolved.dir }, ctx.workspaceRoot);
  } else {
    workspaceRigs = scanDefaultWorkspaceRigs(ctx.workspaceRoot);
  }
  if (focus) {
    const focused = focus;
    workspaceRigs = [focused, ...workspaceRigs.filter((rig) => rig.path !== focused.path)];
  }
  const builtinRigs = listBuiltinRigs(ctx.pluginRoot);
  const lines = [
    'PXS Studio is ready in the side panel (aux_pane) and full page (global).',
    `Resource: ${UI_RESOURCE_URIS.studio}`,
    `Built-in demo rigs (${builtinRigs.length}): ${builtinRigs.map((rig) => rig.id).join(', ') || 'none'} (default ${DEFAULT_RIG_ID}).`,
  ];
  if (focus) lines.push(`Focused rig: ${focus.path}`);
  if (explicitDir) {
    lines.push(`Workspace rig directory: ${args.dir} (${workspaceRigs.length} rig(s))`);
  } else {
    lines.push(`Workspace rigs auto-scanned from ${DEFAULT_WORKSPACE_SCAN_DIRS.join(', ')} (${workspaceRigs.length} rig(s)).`);
  }
  if (workspaceRigs.length > 0) {
    const shown = workspaceRigs.slice(0, 12).map((rig) => rig.path).join(', ');
    lines.push(`Workspace rigs: ${shown}${workspaceRigs.length > 12 ? ', ...' : ''}`);
  }
  return textResult(lines.join('\n'), {
    resourceUri: UI_RESOURCE_URIS.studio,
    entrypoints: ['aux_pane', 'global'],
    builtinRigs,
    workspaceRigs,
    ...(focus ? { rig: focus } : {}),
    ...(typeof args.path === 'string' ? { path: args.path } : {}),
    ...(typeof args.dir === 'string' ? { dir: args.dir } : {}),
  });
}

// App-only helper for the studio view; listed in TOOLS with _meta.ui.visibility: ["app"].
function callListRigs(args: Record<string, unknown>, ctx: ToolCallContext): ToolCallResult {
  const invalid = rejectUnknownArgs(args, ['dir']);
  if (invalid) return invalid;
  const typeError = validateStringArgs(args, ['dir']);
  if (typeError) return typeError;
  let workspaceRigs: WorkspaceRigSummary[] = [];
  const explicitDir = typeof args.dir === 'string';
  if (explicitDir) {
    const err = validateStudioArg(args.dir, 'dir', ctx.workspaceRoot);
    if (err) return err;
    const resolved = resolveWorkspaceDir(args.dir as string, ctx.workspaceRoot);
    if (!resolved.ok) return errorResult(resolved.code, resolved.message);
    workspaceRigs = scanWorkspaceRigs({ root: resolved.root, dir: resolved.dir }, ctx.workspaceRoot);
  } else {
    workspaceRigs = scanDefaultWorkspaceRigs(ctx.workspaceRoot);
  }
  const builtinRigs = listBuiltinRigs(ctx.pluginRoot);
  const lines = [
    `Built-in demo rigs (${builtinRigs.length}): ${builtinRigs.map((rig) => rig.id).join(', ') || 'none'}.`,
    explicitDir
      ? `Workspace rigs (${workspaceRigs.length}) in ${args.dir}.`
      : `Workspace rigs (${workspaceRigs.length}) auto-scanned from ${DEFAULT_WORKSPACE_SCAN_DIRS.join(', ')}.`,
  ];
  return textResult(lines.join('\n'), {
    builtinRigs,
    workspaceRigs,
    ...(typeof args.dir === 'string' ? { dir: args.dir } : {}),
  });
}

function callViewRigFile(args: Record<string, unknown>): ToolCallResult {
  const invalid = rejectUnknownArgs(args, ['file']);
  if (invalid) return invalid;
  let file: { name: string; resourceUri: string } | null = null;
  if (args.file !== undefined) {
    if (typeof args.file !== 'object' || args.file === null || Array.isArray(args.file)) {
      return errorResult('INVALID_INPUT', 'file must be an object with name and resourceUri');
    }
    const raw = args.file as Record<string, unknown>;
    if (typeof raw.name !== 'string' || raw.name.length === 0 || typeof raw.resourceUri !== 'string' || raw.resourceUri.length === 0) {
      return errorResult('INVALID_INPUT', 'file must include string name and resourceUri');
    }
    file = { name: raw.name, resourceUri: raw.resourceUri };
  }
  const text = file
    ? `PXS-Rig Viewer is ready for ${file.name} (${RIG_SCHEMA}).`
    : `PXS-Rig Viewer is ready. Open a .pxsrig file to inspect it.`;
  return textResult(text, {
    resourceUri: UI_RESOURCE_URIS.fileViewer,
    ...(file ? { file } : {}),
  });
}

export function callTool(name: string, rawArgs: unknown, ctx: ToolCallContext): ToolCallResult | null {
  const args = asArgs(rawArgs);
  if (args === null) return errorResult('INVALID_INPUT', 'tool arguments must be an object');
  switch (name) {
    case 'pxs_preview_rig':
      return callPreviewRig(args, ctx);
    case 'pxs_read_rig':
      return callReadRig(args, ctx);
    case 'pxs_open_studio':
      return callOpenStudio(args, ctx);
    case 'pxs_list_rigs':
      return callListRigs(args, ctx);
    case 'pxs_view_rig_file':
      return callViewRigFile(args);
    default:
      return null;
  }
}
