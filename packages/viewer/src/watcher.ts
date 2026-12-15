import { existsSync, readFileSync, readdirSync, unwatchFile, watch, watchFile, type FSWatcher } from 'node:fs';
import { join, relative, sep } from 'node:path';

import type { CharacterWorkspace, WorkspaceIssue } from '@pxs-gen/workspace';

import type { ReloadPush } from './server.ts';

interface ViewerBundle {
  rig: {
    facing: { mode: '2dir' | '4dir' | '8dir' | '3d'; canonicalDirection: string };
    extensions?: Record<string, unknown>;
  };
  equipment: Record<string, string>;
  parts: Record<string, { tags?: string[] }>;
  actions: Record<string, {
    clipId: string;
    durationMs?: number;
    clipRules?: Array<{ clipId: string; whenPartTags?: string[]; whenFacing?: string }>;
  }>;
  clips: Record<string, {
    frames: Array<{ durationMs: number }>;
    facingClips?: Record<string, Array<{ durationMs: number }> | undefined>;
  }>;
}

export interface ViewerState {
  revision: number;
  workspaceRevision: number;
  bundle: ViewerBundle;
  tree: unknown;
  diagnostics: WorkspaceIssue[];
  projection: unknown;
  actions: Array<{ id: string; frameCount: number; durationMs: number }>;
  admittedFacings: string[];
}

export interface ReloadSnapshot {
  push: ReloadPush;
  state: ViewerState;
}

export interface ReloadWatcher {
  scan(): ReloadSnapshot;
  close(): void;
}

interface ReloadWatcherOptions {
  workspace: CharacterWorkspace;
  debounceMs: number;
  onPush(snapshot: ReloadSnapshot): void;
}

function readTrackedFiles(root: string): Map<string, string> {
  const files = new Map<string, string>();
  files.set('character.json', readFileSync(join(root, 'character.json'), 'utf8'));
  let partNames: string[] = [];
  try {
    partNames = readdirSync(join(root, 'parts')).filter((name) => name.endsWith('.json')).sort();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  for (const name of partNames) files.set(`parts/${name}`, readFileSync(join(root, 'parts', name), 'utf8'));
  if (existsSync(join(root, 'bt.json'))) files.set('bt.json', readFileSync(join(root, 'bt.json'), 'utf8'));
  return files;
}

function changedPaths(previous: Map<string, string> | null, next: Map<string, string>): string[] {
  if (previous === null) return [];
  const paths: string[] = [];
  for (const [path, content] of next) if (previous.get(path) !== content) paths.push(path);
  for (const path of previous.keys()) if (!next.has(path)) paths.push(path);
  return paths.sort();
}

function changedIds(paths: string[]): string[] {
  const ids = new Set<string>();
  for (const path of paths) {
    if (path === 'character.json') ids.add('character');
    else if (path === 'bt.json') ids.add('bt');
    else {
      const match = /^parts\/([^/]+)\.json$/.exec(path);
      if (match) ids.add(`part:${match[1]}`);
    }
  }
  return [...ids].sort();
}

function admittedFacings(bundle: ViewerBundle): string[] {
  switch (bundle.rig.facing.mode) {
    case '2dir': return ['e', 'w'];
    case '4dir': return ['e', 'w', 'n', 's'];
    case '8dir':
    case '3d': return ['e', 'w', 'n', 's', 'ne', 'nw', 'se', 'sw'];
  }
}

function resolveClipId(bundle: ViewerBundle, action: ViewerBundle['actions'][string], facing: ViewerBundle['rig']['facing']['canonicalDirection']): string {
  const tags = new Set<string>();
  for (const partId of Object.values(bundle.equipment)) {
    for (const tag of bundle.parts[partId]?.tags ?? []) tags.add(tag);
  }
  let best: { clipId: string; tier: number } | undefined;
  for (const rule of action.clipRules ?? []) {
    const tagsMatch = rule.whenPartTags === undefined || rule.whenPartTags.some((tag) => tags.has(tag));
    const facingMatch = rule.whenFacing === undefined || rule.whenFacing === facing;
    if (!tagsMatch || !facingMatch) continue;
    const tier = (rule.whenFacing === undefined ? 0 : 1) + (rule.whenPartTags === undefined ? 0 : 2);
    if (best === undefined || tier > best.tier) best = { clipId: rule.clipId, tier };
  }
  return best?.clipId ?? action.clipId;
}

function actionsOf(bundle: ViewerBundle): Array<{ id: string; frameCount: number; durationMs: number }> {
  const facing = bundle.rig.facing.canonicalDirection;
  return Object.keys(bundle.actions).sort().map((id) => {
    const action = bundle.actions[id];
    const clip = bundle.clips[resolveClipId(bundle, action, facing)];
    const frames = clip?.facingClips?.[facing] ?? clip?.frames ?? [];
    return {
      id,
      frameCount: frames.length,
      durationMs: action.durationMs ?? frames.reduce((total, frame) => total + frame.durationMs, 0),
    };
  });
}

function projectionOf(bundle: ViewerBundle): unknown {
  const rig2d = bundle.rig.extensions?.['pxs.rig2d'] as { defaultProjection?: unknown } | undefined;
  return rig2d?.defaultProjection ?? null;
}

function scanErrorDiagnostic(error: unknown): WorkspaceIssue {
  const code = typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string'
    ? error.code
    : 'VIEWER_SCAN_FAILED';
  return {
    code,
    severity: 'error',
    path: '',
    message: error instanceof Error ? error.message : String(error),
  };
}

export function createReloadWatcher(options: ReloadWatcherOptions): ReloadWatcher {
  const { workspace, debounceMs, onPush } = options;
  let previousFiles: Map<string, string> | null = null;
  let revision = 0;
  let timer: NodeJS.Timeout | undefined;
  let lastValid: ReloadSnapshot;

  const performScan = (): ReloadSnapshot => {
    const files = readTrackedFiles(workspace.path);
    const paths = changedPaths(previousFiles, files);
    previousFiles = files;
    const bundle = workspace.readBundle();
    const tree = workspace.tree;
    const diagnostics = workspace.validate({ strict: false }).issues;
    const workspaceRevision = workspace.revision;
    const state: ViewerState = {
      revision: revision + 1,
      workspaceRevision,
      bundle,
      tree,
      diagnostics,
      projection: projectionOf(bundle),
      actions: actionsOf(bundle),
      admittedFacings: admittedFacings(bundle),
    };
    const push: ReloadPush = {
      revision: state.revision,
      workspaceRevision,
      changedIds: changedIds(paths),
      diagnostics,
    };
    const snapshot = { push, state };
    revision = push.revision;
    lastValid = snapshot;
    return snapshot;
  };

  const failedSnapshot = (error: unknown): ReloadPush => {
    const diagnostic = scanErrorDiagnostic(error);
    const push: ReloadPush = {
      revision: revision + 1,
      workspaceRevision: lastValid.push.workspaceRevision,
      changedIds: [],
      diagnostics: [diagnostic],
    };
    revision = push.revision;
    return push;
  };

  const scheduleScan = (): void => {
    syncWatchedFiles();
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      let snapshot: ReloadSnapshot;
      try {
        snapshot = performScan();
      } catch (error) {
        const push = failedSnapshot(error);
        snapshot = {
          push,
          state: {
            ...lastValid.state,
            revision: push.revision,
            workspaceRevision: push.workspaceRevision,
            diagnostics: push.diagnostics,
          },
        };
      }
      onPush(snapshot);
    }, debounceMs);
  };
  const watchers: FSWatcher[] = [];
  // shortcut: some hosts miss in-place fs.watch writes; poll tracked files every 250 ms until those hosts deliver reliable events.
  const statWatchers = new Set<string>();
  const watchedDirectories = new Set<string>();
  const watchDirectory = (directory: string): void => {
    if (watchedDirectories.has(directory)) return;
    watchedDirectories.add(directory);
    watchers.push(watch(directory, (_event, filename) => {
      const rawPath = filename?.toString();
      const path = rawPath === undefined ? '' : relative(workspace.path, join(directory, rawPath)).split(sep).join('/');
      if (path === '.pxs-gen/tmp' || path.startsWith('.pxs-gen/tmp/')) return;
      if (directory === workspace.path && rawPath === 'parts') watchDirectory(join(workspace.path, 'parts'));
      scheduleScan();
    }));
  };
  const watchStat = (path: string): void => {
    if (statWatchers.has(path)) return;
    statWatchers.add(path);
    watchFile(path, { interval: 250 }, scheduleScan);
  };
  const syncWatchedFiles = (): void => {
    watchStat(join(workspace.path, 'character.json'));
    watchStat(join(workspace.path, 'bt.json'));
    watchStat(join(workspace.path, '.pxs-gen/revision.json'));
    watchStat(join(workspace.path, 'parts'));
    let partNames: string[] = [];
    try {
      partNames = readdirSync(join(workspace.path, 'parts')).filter((name) => name.endsWith('.json'));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    for (const name of partNames) watchStat(join(workspace.path, 'parts', name));
  };
  watchDirectory(workspace.path);
  if (existsSync(join(workspace.path, 'parts'))) watchDirectory(join(workspace.path, 'parts'));
  watchDirectory(join(workspace.path, '.pxs-gen'));
  syncWatchedFiles();

  return {
    scan() {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      return performScan();
    },
    close() {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      for (const watcher of watchers) watcher.close();
      for (const path of statWatchers) unwatchFile(path, scheduleScan);
    },
  };
}
