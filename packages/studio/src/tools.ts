import { existsSync, readdirSync, readFileSync, realpathSync, statSync, type Dirent, type Stats } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import {
  DEFAULT_RIG_ID,
  MAX_RIG_BYTES,
  RIG_SCHEMA,
  RIGS_MANIFEST_SCHEMA,
  VFX_BANK_SCHEMA,
  listBuiltinModularRigs,
  loadBuiltinVfxBank,
  loadRigSource,
  normalizeWorkspaceRoots,
  resolveExistingWorkspaceRoots,
  validateRigSourcePath,
  type RigLoadFailure,
  type RigLoadSuccess,
  type RigSourceErrorCode,
} from './rig-source.ts';
import { UI_RESOURCE_URIS } from './resources.ts';
import {
  writeRigSlotOverrides,
  writeSlotsFileOverrides,
  type OverridesIoErrorCode,
} from './slot-overrides-io.ts';

export interface ToolDescriptor {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  _meta: Record<string, unknown>;
}

export interface ToolCallContext {
  workspaceRoot: string;
  workspaceRoots?: readonly string[];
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
const DEFAULT_WORKSPACE_SCAN_DIRS = ['.pxs-gen', 'public/rigs', 'packages/pipeline/rigs'];
const MAX_SCAN_DEPTH = 4;
const MAX_WORKSPACE_RIGS = 50;
const MAX_SCAN_ENTRIES = 5000;
const MAX_SCAN_DIRS = 200;
const MAX_SCAN_FILES = 200;
const MAX_SCAN_BYTES = 50 * 1024 * 1024;
const MAX_IDENTIFIER_CHARS = 80;
const MAX_PATH_CHARS = 200;
const MAX_STRUCTURED_PATH_CHARS = 4096;
const MAX_ACTION_NAMES = 24;
const MAX_ACTION_NAME_CHARS = 48;

const RIG_SOURCE_INPUT_SCHEMA = {
  type: 'object',
  properties: {
    path: {
      type: 'string',
      description: 'Workspace-relative path to a pxs-rig-character/1 rig file (.json, .rig.json, or .pxsrig).',
    },
    rigId: {
      type: 'string',
      description: 'Built-in demo rig id from packages/pipeline/rigs/rigs-manifest.json.',
    },
  },
  additionalProperties: false,
};

const READ_RIG_INPUT_SCHEMA = {
  type: 'object',
  properties: {
    path: RIG_SOURCE_INPUT_SCHEMA.properties.path,
    rigId: RIG_SOURCE_INPUT_SCHEMA.properties.rigId,
    includeVfxBank: {
      type: 'boolean',
      description: 'When true, UI-capable peers also receive the bundled vfx-bank/1 JSON in structuredContent.vfxBank. May be called alone without path or rigId.',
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
      'App-only helper that reads and validates a pxs-rig-character/1 rig bundle from a workspace path (.json, .rig.json, .pxsrig) or a built-in demo rigId, and can optionally return the bundled vfx-bank/1 JSON on demand (includeVfxBank: true, alone or with a rig). Returns a concise text summary; UI-capable peers (negotiated io.modelcontextprotocol/ui) also receive the full rig JSON in structuredContent.rig and/or structuredContent.vfxBank, while non-UI peers receive only the summary and lightweight metadata.',
    inputSchema: READ_RIG_INPUT_SCHEMA,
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
  {
    name: 'pxs_save_rig_overrides',
    description:
      'App-only helper that validates and persists pxs-slot-overrides/1 into a workspace rig file (target="rig") or a slots file/store (target="slots_file") with containment, symlink refusal, and optional SHA-256 optimistic concurrency.',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', enum: ['rig', 'slots_file'] },
        path: { type: 'string' },
        rigId: { type: 'string' },
        overrides: { type: 'object' },
        expectedSha256: { type: 'string' },
      },
      required: ['target', 'path', 'overrides'],
      additionalProperties: false,
    },
    _meta: { ui: { visibility: ['app'] } },
  },
];

function textResult(text: string, structuredContent: Record<string, unknown>): ToolCallResult {
  return { content: [{ type: 'text', text }], structuredContent };
}

function errorResult(
  code: RigSourceErrorCode | OverridesIoErrorCode | 'INVALID_INPUT' | 'FORBIDDEN',
  message: string,
  extra?: Record<string, unknown>,
): ToolCallResult {
  return {
    isError: true,
    content: [{ type: 'text', text: `ERROR ${code}: ${message}` }],
    structuredContent: { error: { code, message, ...(extra ?? {}) } },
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

function boundText(value: unknown, maxChars: number): string {
  const raw = typeof value === 'string' ? value : String(value ?? '');
  const cleaned = raw.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxChars) return cleaned;
  return `${cleaned.slice(0, Math.max(0, maxChars - 3))}...`;
}

function boundIdentifier(value: unknown): string {
  return boundText(value, MAX_IDENTIFIER_CHARS);
}

function boundPath(value: unknown): string {
  return boundText(value, MAX_PATH_CHARS);
}

// Functional structured fields (paths, URIs) must stay exact so deep workspace paths still resolve.
function exactPath(value: unknown): string {
  const raw = typeof value === 'string' ? value : String(value ?? '');
  const cleaned = raw.replace(/[\u0000-\u001f\u007f]+/g, '');
  return cleaned.length <= MAX_STRUCTURED_PATH_CHARS ? cleaned : cleaned.slice(0, MAX_STRUCTURED_PATH_CHARS);
}

function boundSource(source: RigLoadSuccess['source']): RigLoadSuccess['source'] {
  return {
    kind: source.kind,
    id: boundIdentifier(source.id),
    ...(source.path !== undefined ? { path: exactPath(source.path) } : {}),
    ...(source.label !== undefined ? { label: boundIdentifier(source.label) } : {}),
  };
}

function summarizeActions(rig: Record<string, unknown>): { names: string[]; total: number } {
  const keys = rig.actions && typeof rig.actions === 'object' ? Object.keys(rig.actions as Record<string, unknown>) : [];
  return {
    names: keys.slice(0, MAX_ACTION_NAMES).map((name) => boundText(name, MAX_ACTION_NAME_CHARS)),
    total: keys.length,
  };
}

function sanitizeViewport(raw: unknown): Record<string, number> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const viewport = raw as Record<string, unknown>;
  const out: Record<string, number> = {};
  for (const key of ['width', 'height', 'baseOffsetY']) {
    const value = viewport[key];
    if (typeof value === 'number' && Number.isFinite(value)) out[key] = value;
  }
  return Object.keys(out).length > 0 ? out : null;
}

function summarizeRig(rig: Record<string, unknown>, loaded: RigLoadSuccess): string {
  const { names, total } = summarizeActions(rig);
  const viewport: Record<string, unknown> =
    rig.viewport && typeof rig.viewport === 'object' && !Array.isArray(rig.viewport) ? (rig.viewport as Record<string, unknown>) : {};
  const width = typeof viewport.width === 'number' && Number.isFinite(viewport.width) ? viewport.width : '?';
  const height = typeof viewport.height === 'number' && Number.isFinite(viewport.height) ? viewport.height : '?';
  const actionList = names.length > 0
    ? names.join(', ') + (total > names.length ? `, ... (+${total - names.length} more)` : '')
    : 'none';
  const lines = [
    `PXS-Rig: ${boundIdentifier(loaded.source.id)} (${loaded.schemaVersion})`,
    `Source: ${loaded.source.kind}${loaded.source.kind === 'path' ? ` (${boundPath(loaded.source.path ?? loaded.source.id)})` : ` (${boundIdentifier(loaded.source.id)})`}`,
    `Profile: ${boundText(typeof rig.profile === 'string' ? rig.profile : 'unknown', MAX_IDENTIFIER_CHARS)} | Cell: ${typeof rig.cell === 'number' && Number.isFinite(rig.cell) ? rig.cell : 'unknown'} | Viewport: ${width}x${height}`,
    `Actions (${total}): ${actionList}`,
    `Bytes: ${loaded.bytes}`,
  ];
  if (loaded.source.label) lines.push(`Label: ${boundIdentifier(loaded.source.label)}`);
  return lines.join('\n');
}

function activeRootsOf(ctx: ToolCallContext): string[] {
  return normalizeWorkspaceRoots(ctx.workspaceRoot, ctx.workspaceRoots);
}

function pluginRootHint(roots: readonly string[], pluginRoot: string): string | null {
  if (roots.length !== 1) return null;
  try {
    if (realpathSync(roots[0]!) !== realpathSync(pluginRoot)) return null;
  } catch {
    return null;
  }
  return `Note: Resolved workspace root is the plugin directory (${boundPath(roots[0]!)}). To browse another project, advertise MCP roots or set PXS_WORKSPACE_ROOT.`;
}

function loadRigArgs(args: Record<string, unknown>, ctx: ToolCallContext) {
  const roots = activeRootsOf(ctx);
  return loadRigSource({
    ...(args.path !== undefined ? { path: args.path as string } : {}),
    ...(args.rigId !== undefined ? { rigId: args.rigId as string } : {}),
    workspaceRoot: roots[0]!,
    workspaceRoots: roots,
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
  const { names, total } = summarizeActions(rig);
  return textResult(summarizeRig(rig, loaded), {
    rigId: boundIdentifier(loaded.source.id),
    schemaVersion: loaded.schemaVersion,
    profile: typeof rig.profile === 'string' ? boundIdentifier(rig.profile) : null,
    cell: typeof rig.cell === 'number' && Number.isFinite(rig.cell) ? rig.cell : null,
    viewport: sanitizeViewport(rig.viewport),
    actions: names,
    actionCount: total,
    bytes: loaded.bytes,
    source: boundSource(loaded.source),
    resourceUri: UI_RESOURCE_URIS.previewCard,
    defaultRigId: DEFAULT_RIG_ID,
  });
}

function callReadRig(args: Record<string, unknown>, ctx: ToolCallContext): ToolCallResult {
  const invalid = rejectUnknownArgs(args, ['path', 'rigId', 'includeVfxBank']);
  if (invalid) return invalid;
  const typeError = validateStringArgs(args, ['path', 'rigId']);
  if (typeError) return typeError;
  if (args.includeVfxBank !== undefined && typeof args.includeVfxBank !== 'boolean') {
    return errorResult('INVALID_INPUT', 'includeVfxBank must be a boolean');
  }
  const wantsVfxBank = args.includeVfxBank === true;
  const includeFull = ctx.uiCapable === true;
  if (wantsVfxBank && args.path === undefined && args.rigId === undefined) {
    const vfxLoaded = loadBuiltinVfxBank(ctx.pluginRoot);
    if (!vfxLoaded.ok) return errorResult(vfxLoaded.code, vfxLoaded.message);
    const summary = includeFull
      ? `VFX bank: ${VFX_BANK_SCHEMA} (${vfxLoaded.assetCount} assets, ${vfxLoaded.bytes} bytes).\nFull VFX bank JSON is in structuredContent.vfxBank.`
      : `VFX bank: ${VFX_BANK_SCHEMA} (${vfxLoaded.assetCount} assets, ${vfxLoaded.bytes} bytes).\nFull VFX bank JSON is omitted for non-UI peers.`;
    return textResult(summary, {
      schemaVersion: VFX_BANK_SCHEMA,
      assetCount: vfxLoaded.assetCount,
      bytes: vfxLoaded.bytes,
      ...(includeFull ? { vfxBank: vfxLoaded.vfxBank } : {}),
    });
  }
  const loaded = loadRigArgs(args, ctx);
  if (!loaded.ok) return errorResult(loaded.code, loaded.message);
  let vfxBank: Record<string, unknown> | undefined;
  let vfxSummary: string | undefined;
  if (wantsVfxBank) {
    const vfxLoaded = loadBuiltinVfxBank(ctx.pluginRoot);
    if (!vfxLoaded.ok) return errorResult(vfxLoaded.code, vfxLoaded.message);
    vfxSummary = includeFull
      ? `VFX bank: ${VFX_BANK_SCHEMA} (${vfxLoaded.assetCount} assets, ${vfxLoaded.bytes} bytes) in structuredContent.vfxBank.`
      : `VFX bank: ${VFX_BANK_SCHEMA} (${vfxLoaded.assetCount} assets, ${vfxLoaded.bytes} bytes); full JSON omitted for non-UI peers.`;
    if (includeFull) vfxBank = vfxLoaded.vfxBank;
  }
  const lines = [
    summarizeRig(loaded.rig, loaded),
    includeFull ? 'Full rig JSON is in structuredContent.rig.' : 'Full rig JSON is omitted for non-UI peers.',
  ];
  if (vfxSummary) lines.push(vfxSummary);
  return textResult(lines.join('\n'), {
    id: boundIdentifier(loaded.source.id),
    schemaVersion: loaded.schemaVersion,
    bytes: loaded.bytes,
    source: boundSource(loaded.source),
    ...(loaded.sha256 !== undefined ? { sha256: loaded.sha256 } : {}),
    ...(includeFull ? { rig: loaded.rig } : {}),
    ...(vfxBank !== undefined ? { vfxBank } : {}),
  });
}

function isWithin(root: string, candidate: string): boolean {
  const rel = relative(root, candidate);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

function sourceFailure(code: RigSourceErrorCode, message: string): RigLoadFailure {
  return { ok: false, code, message };
}

function validateStudioArg(value: unknown, key: string, workspaceRoots: readonly string[]): ToolCallResult | null {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return errorResult('INVALID_INPUT', `${key} must be a non-empty string`);
  }
  let failure: RigLoadFailure | null;
  try {
    failure = validateRigSourcePath(value, workspaceRoots[0]!, workspaceRoots);
  } catch {
    return errorResult('NOT_FOUND', 'workspace root does not exist');
  }
  return failure ? errorResult(failure.code, `${key}: ${failure.message}`) : null;
}

function listBuiltinRigs(pluginRoot: string): BuiltinRigSummary[] {
  const manifestPath = join(resolve(pluginRoot), 'packages', 'pipeline', 'rigs', 'rigs-manifest.json');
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
      id: boundIdentifier(candidate.id),
      label: boundIdentifier(typeof candidate.label === 'string' ? candidate.label : candidate.id),
      ...(typeof candidate.profile === 'string' ? { profile: boundIdentifier(candidate.profile) } : {}),
      ...(candidate.default === true ? { default: true } : {}),
    });
  }
  return rigs;
}

function resolveWorkspaceDir(
  rawDir: string,
  workspaceRoots: readonly string[],
  primaryOverride?: boolean,
): { ok: true; root: string; dir: string; isPrimary: boolean } | RigLoadFailure {
  const roots = resolveExistingWorkspaceRoots(workspaceRoots);
  if (roots.length === 0) {
    return sourceFailure('NOT_FOUND', 'workspace root does not exist');
  }
  if (isAbsolute(rawDir)) {
    const lexical = resolve(rawDir);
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
    const matched = roots.find((root) => isWithin(root.realRoot, realDir));
    if (!matched) {
      const lexicalInside = roots.some((root) => isWithin(root.realRoot, lexical) || isWithin(root.lexicalRoot, lexical));
      return sourceFailure(
        lexicalInside ? 'SYMLINK_ESCAPE' : 'OUT_OF_BOUNDS',
        lexicalInside ? 'dir symlink escapes the workspace root' : 'dir escapes the workspace root',
      );
    }
    return {
      ok: true,
      root: matched.realRoot,
      dir: realDir,
      isPrimary: primaryOverride ?? matched.isPrimary,
    };
  }
  for (const root of roots) {
    const lexical = resolve(root.lexicalRoot, rawDir);
    if (!existsSync(lexical)) continue;
    let stat: Stats;
    try {
      stat = statSync(lexical);
    } catch {
      continue;
    }
    if (!stat.isDirectory()) {
      return sourceFailure('INVALID_INPUT', 'dir must be a directory');
    }
    let realDir: string;
    try {
      realDir = realpathSync(lexical);
    } catch {
      continue;
    }
    if (!isWithin(root.realRoot, realDir)) {
      return sourceFailure('SYMLINK_ESCAPE', 'dir symlink escapes the workspace root');
    }
    return {
      ok: true,
      root: root.realRoot,
      dir: realDir,
      isPrimary: primaryOverride ?? root.isPrimary,
    };
  }
  return sourceFailure('NOT_FOUND', 'workspace rig directory not found');
}

interface ScanBudget {
  entries: number;
  dirs: number;
  files: number;
  bytes: number;
}

function scanWorkspaceRigs(
  scan: { root: string; dir: string; isPrimary: boolean },
  options: { includePxsGen?: boolean; budget?: ScanBudget; seenRealPaths?: Set<string> } = {},
): WorkspaceRigSummary[] {
  const rigs: WorkspaceRigSummary[] = [];
  const budget: ScanBudget = options.budget || { entries: 0, dirs: 0, files: 0, bytes: 0 };
  const seenRealPaths = options.seenRealPaths ?? new Set<string>();
  const includePxsGen = options.includePxsGen === true;
  const pending: Array<{ dir: string; depth: number }> = [{ dir: scan.dir, depth: 0 }];
  let capped = false;
  while (pending.length > 0 && rigs.length < MAX_WORKSPACE_RIGS && !capped) {
    if (budget.dirs >= MAX_SCAN_DIRS) break;
    const current = pending.pop()!;
    budget.dirs++;
    let entries: Dirent[];
    try {
      entries = readdirSync(current.dir, { withFileTypes: true });
    } catch {
      continue;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (rigs.length >= MAX_WORKSPACE_RIGS) break;
      if (budget.entries >= MAX_SCAN_ENTRIES) {
        capped = true;
        break;
      }
      budget.entries++;
      const keepPxsGen = includePxsGen && entry.name === '.pxs-gen';
      if (!keepPxsGen && (entry.name.startsWith('.') || entry.name === 'node_modules')) continue;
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
      if (budget.files >= MAX_SCAN_FILES) {
        capped = true;
        break;
      }
      let fileSize: number;
      let realFull: string;
      try {
        fileSize = statSync(full).size;
        realFull = realpathSync(full);
      } catch {
        continue;
      }
      if (seenRealPaths.has(realFull)) continue;
      if (fileSize > MAX_RIG_BYTES) continue;
      if (budget.bytes + fileSize > MAX_SCAN_BYTES) {
        capped = true;
        break;
      }
      budget.files++;
      budget.bytes += fileSize;
      const loaded = loadRigSource({ path: relPath, workspaceRoot: scan.root });
      // Invalid schema/JSON, oversize files, and escaping symlinks are skipped during scans.
      if (!loaded.ok) continue;
      seenRealPaths.add(realFull);
      const displayPath = scan.isPrimary ? relPath : join(scan.root, relPath);
      rigs.push({
        id: boundIdentifier(loaded.source.id),
        path: exactPath(displayPath),
        schemaVersion: loaded.schemaVersion,
        bytes: loaded.bytes,
        ...(loaded.source.label ? { label: boundIdentifier(loaded.source.label) } : {}),
      });
    }
  }
  rigs.sort((a, b) => a.path.localeCompare(b.path));
  return rigs;
}

function summarizeWorkspaceRig(loaded: RigLoadSuccess, path: string): WorkspaceRigSummary {
  return {
    id: boundIdentifier(loaded.source.id),
    path: exactPath(path),
    schemaVersion: loaded.schemaVersion,
    bytes: loaded.bytes,
  };
}

function scanDefaultWorkspaceRigs(workspaceRoots: readonly string[]): WorkspaceRigSummary[] {
  const rigs: WorkspaceRigSummary[] = [];
  const seenPaths = new Set<string>();
  const seenRealPaths = new Set<string>();
  const seenDirs = new Set<string>();
  const budget: ScanBudget = { entries: 0, dirs: 0, files: 0, bytes: 0 };
  const roots = resolveExistingWorkspaceRoots(workspaceRoots);
  for (const root of roots) {
    if (rigs.length >= MAX_WORKSPACE_RIGS) break;
    for (const relDir of DEFAULT_WORKSPACE_SCAN_DIRS) {
      if (rigs.length >= MAX_WORKSPACE_RIGS) break;
      let resolved: { ok: true; root: string; dir: string; isPrimary: boolean } | RigLoadFailure;
      try {
        resolved = resolveWorkspaceDir(relDir, [root.realRoot], root.isPrimary);
      } catch {
        continue;
      }
      if (!resolved.ok || seenDirs.has(resolved.dir)) continue;
      seenDirs.add(resolved.dir);
      for (const rig of scanWorkspaceRigs(
        { root: resolved.root, dir: resolved.dir, isPrimary: resolved.isPrimary },
        { budget, seenRealPaths },
      )) {
        if (seenPaths.has(rig.path)) continue;
        seenPaths.add(rig.path);
        rigs.push(rig);
        if (rigs.length >= MAX_WORKSPACE_RIGS) break;
      }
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
  const roots = activeRootsOf(ctx);
  let focus: WorkspaceRigSummary | null = null;
  if (typeof args.path === 'string') {
    const err = validateStudioArg(args.path, 'path', roots);
    if (err) return err;
    const loaded = loadRigSource({ path: args.path, workspaceRoot: roots[0]!, workspaceRoots: roots });
    if (!loaded.ok) return errorResult(loaded.code, loaded.message);
    focus = summarizeWorkspaceRig(loaded, args.path);
  }
  let workspaceRigs: WorkspaceRigSummary[] = [];
  const explicitDir = typeof args.dir === 'string';
  if (explicitDir) {
    const err = validateStudioArg(args.dir, 'dir', roots);
    if (err) return err;
    const resolved = resolveWorkspaceDir(args.dir as string, roots);
    if (!resolved.ok) return errorResult(resolved.code, resolved.message);
    workspaceRigs = scanWorkspaceRigs(
      { root: resolved.root, dir: resolved.dir, isPrimary: resolved.isPrimary },
      { includePxsGen: true },
    );
  } else {
    workspaceRigs = scanDefaultWorkspaceRigs(roots);
  }
  if (focus) {
    const focused = focus;
    workspaceRigs = [focused, ...workspaceRigs.filter((rig) => rig.path !== focused.path)];
  }
  const builtinRigs = listBuiltinRigs(ctx.pluginRoot);
  const modularRigs = listBuiltinModularRigs(ctx.pluginRoot);
  const builtinShown = builtinRigs.slice(0, 12).map((rig) => rig.id).join(', ') || 'none';
  const lines = [
    'PXS Studio is ready in the side panel (aux_pane) and full page (global).',
    `Resource: ${UI_RESOURCE_URIS.studio}`,
    `Built-in demo rigs (${builtinRigs.length}): ${builtinShown}${builtinRigs.length > 12 ? ', ...' : ''} (default ${DEFAULT_RIG_ID}).`,
  ];
  if (modularRigs.length > 0) {
    const modularShown = modularRigs.slice(0, 12).map((rig) => rig.id).join(', ');
    lines.push(`Modular 64x64 built-in rigs (${modularRigs.length}): ${modularShown}${modularRigs.length > 12 ? ', ...' : ''}.`);
  }
  if (focus) lines.push(`Focused rig: ${boundPath(focus.path)}`);
  if (explicitDir) {
    lines.push(`Workspace rig directory: ${boundPath(args.dir)} (${workspaceRigs.length} rig(s))`);
  } else {
    lines.push(`Workspace rigs auto-scanned from ${DEFAULT_WORKSPACE_SCAN_DIRS.join(', ')} (${workspaceRigs.length} rig(s)).`);
  }
  if (workspaceRigs.length > 0) {
    const shown = workspaceRigs.slice(0, 12).map((rig) => boundPath(rig.path)).join(', ');
    lines.push(`Workspace rigs: ${shown}${workspaceRigs.length > 12 ? ', ...' : ''}`);
  }
  const hint = pluginRootHint(roots, ctx.pluginRoot);
  if (hint) lines.push(hint);
  return textResult(lines.join('\n'), {
    resourceUri: UI_RESOURCE_URIS.studio,
    entrypoints: ['aux_pane', 'global'],
    builtinRigs,
    modularRigs,
    workspaceRigs,
    ...(focus ? { focus } : {}),
    ...(typeof args.path === 'string' ? { path: exactPath(args.path) } : {}),
    ...(typeof args.dir === 'string' ? { dir: exactPath(args.dir) } : {}),
  });
}

// App-only helper for the studio view; listed in TOOLS with _meta.ui.visibility: ["app"].
function callListRigs(args: Record<string, unknown>, ctx: ToolCallContext): ToolCallResult {
  const invalid = rejectUnknownArgs(args, ['dir']);
  if (invalid) return invalid;
  const typeError = validateStringArgs(args, ['dir']);
  if (typeError) return typeError;
  const roots = activeRootsOf(ctx);
  let workspaceRigs: WorkspaceRigSummary[] = [];
  const explicitDir = typeof args.dir === 'string';
  if (explicitDir) {
    const err = validateStudioArg(args.dir, 'dir', roots);
    if (err) return err;
    const resolved = resolveWorkspaceDir(args.dir as string, roots);
    if (!resolved.ok) return errorResult(resolved.code, resolved.message);
    workspaceRigs = scanWorkspaceRigs(
      { root: resolved.root, dir: resolved.dir, isPrimary: resolved.isPrimary },
      { includePxsGen: true },
    );
  } else {
    workspaceRigs = scanDefaultWorkspaceRigs(roots);
  }
  const builtinRigs = listBuiltinRigs(ctx.pluginRoot);
  const modularRigs = listBuiltinModularRigs(ctx.pluginRoot);
  const builtinShown = builtinRigs.slice(0, 12).map((rig) => rig.id).join(', ') || 'none';
  const lines = [
    `Built-in demo rigs (${builtinRigs.length}): ${builtinShown}${builtinRigs.length > 12 ? ', ...' : ''}.`,
    explicitDir
      ? `Workspace rigs (${workspaceRigs.length}) in ${boundPath(args.dir)}.`
      : `Workspace rigs (${workspaceRigs.length}) auto-scanned from ${DEFAULT_WORKSPACE_SCAN_DIRS.join(', ')}.`,
  ];
  if (modularRigs.length > 0) {
    const modularShown = modularRigs.slice(0, 12).map((rig) => rig.id).join(', ');
    lines.splice(1, 0, `Modular 64x64 built-in rigs (${modularRigs.length}): ${modularShown}${modularRigs.length > 12 ? ', ...' : ''}.`);
  }
  const hint = pluginRootHint(roots, ctx.pluginRoot);
  if (hint) lines.push(hint);
  return textResult(lines.join('\n'), {
    builtinRigs,
    modularRigs,
    workspaceRigs,
    ...(typeof args.dir === 'string' ? { dir: exactPath(args.dir) } : {}),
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
    if (/[\u0000-\u001f\u007f]/.test(raw.resourceUri)) {
      return errorResult('INVALID_INPUT', 'file.resourceUri must not contain control characters');
    }
    file = { name: boundPath(raw.name), resourceUri: exactPath(raw.resourceUri) };
  }
  const text = file
    ? `PXS-Rig Viewer is ready for ${file.name} (${RIG_SCHEMA}).`
    : `PXS-Rig Viewer is ready. Open a .pxsrig file to inspect it.`;
  return textResult(text, {
    resourceUri: UI_RESOURCE_URIS.fileViewer,
    ...(file ? { file } : {}),
  });
}

function callSaveRigOverrides(args: Record<string, unknown>, ctx: ToolCallContext): ToolCallResult {
  if (ctx.uiCapable !== true) {
    return errorResult('FORBIDDEN', 'pxs_save_rig_overrides requires a UI-capable peer (io.modelcontextprotocol/ui)');
  }
  const invalid = rejectUnknownArgs(args, ['target', 'path', 'rigId', 'overrides', 'expectedSha256']);
  if (invalid) return invalid;
  const target = args.target;
  if (target !== 'rig' && target !== 'slots_file') {
    return errorResult('INVALID_INPUT', 'target must be "rig" or "slots_file"');
  }
  const rawPath = args.path;
  if (typeof rawPath !== 'string' || rawPath.trim().length === 0) {
    return errorResult('INVALID_INPUT', 'path must be a non-empty string');
  }
  if (rawPath.trimStart().startsWith('builtin:')) {
    return errorResult('INVALID_INPUT', 'built-in demo rigs are read-only and cannot be saved');
  }
  if (args.rigId !== undefined && typeof args.rigId !== 'string') {
    return errorResult('INVALID_INPUT', 'rigId must be a string');
  }
  if (args.expectedSha256 !== undefined && typeof args.expectedSha256 !== 'string') {
    return errorResult('INVALID_INPUT', 'expectedSha256 must be a string');
  }
  if (args.overrides === null || typeof args.overrides !== 'object' || Array.isArray(args.overrides)) {
    return errorResult('INVALID_INPUT', 'overrides must be a JSON object');
  }
  if (target === 'rig' && args.rigId !== undefined) {
    return errorResult('INVALID_INPUT', 'rigId is only supported when target is "slots_file"');
  }
  const roots = activeRootsOf(ctx);
  const outcome = target === 'rig'
    ? writeRigSlotOverrides({
        workspaceRoot: roots[0]!,
        workspaceRoots: roots,
        path: rawPath,
        overrides: args.overrides,
        ...(args.expectedSha256 !== undefined ? { expectedSha256: args.expectedSha256 } : {}),
      })
    : writeSlotsFileOverrides({
        workspaceRoot: roots[0]!,
        workspaceRoots: roots,
        path: rawPath,
        overrides: args.overrides,
        ...(args.rigId !== undefined ? { rigId: args.rigId } : {}),
        ...(args.expectedSha256 !== undefined ? { expectedSha256: args.expectedSha256 } : {}),
      });
  if (!outcome.ok) {
    return errorResult(
      outcome.code,
      outcome.message,
      outcome.currentSha256 !== undefined ? { currentSha256: outcome.currentSha256 } : undefined,
    );
  }
  const summary = `Saved slotOverrides to ${boundPath(outcome.path)} (${outcome.target}, ${outcome.bytes} bytes, sha256=${outcome.sha256.slice(0, 12)}).`;
  return textResult(summary, {
    ok: true,
    target: outcome.target,
    path: exactPath(outcome.path),
    ...(outcome.rigId !== undefined ? { rigId: boundIdentifier(outcome.rigId) } : {}),
    sha256: outcome.sha256,
    bytes: outcome.bytes,
    slotOverrides: outcome.slotOverrides,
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
    case 'pxs_save_rig_overrides':
      return callSaveRigOverrides(args, ctx);
    case 'pxs_view_rig_file':
      return callViewRigFile(args);
    default:
      return null;
  }
}
