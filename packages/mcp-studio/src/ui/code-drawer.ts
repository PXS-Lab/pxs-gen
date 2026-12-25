/**
 * `Get Code` drawer model with real relative workspace/file paths (never server API URLs),
 * HTML / JavaScript / React tabs synced to action, direction, palette, outfit, and scale.
 */

import { DEFAULT_LUT, buildIntegrationSnippet } from './player.ts';
import type { RigBundle } from './player.ts';
import type { Locale } from './i18n.ts';
import { translate } from './i18n.ts';
import { sanitizeIdentifier } from './bridge.ts';
import { isRecord } from './guards.ts';

export type CodeTabId = 'html' | 'js' | 'react';

export const CODE_TABS: readonly { id: CodeTabId; labelKey: string }[] = [
  { id: 'html', labelKey: 'tabHtml' },
  { id: 'js', labelKey: 'tabJs' },
  { id: 'react', labelKey: 'tabReact' },
];

export interface RelativePathInput {
  path?: string | null;
  fileName?: string | null;
  file?: unknown;
  source?: { kind?: string; id?: string; path?: string } | null;
  rigId?: string | null;
}

function stripControlChars(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 32 && code !== 127) out += text[i];
  }
  return out;
}

function basename(raw: string): string {
  const normalized = stripControlChars(raw).split('\\').join('/');
  const parts = normalized.split('/').filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1]! : '';
}

function cleanRelative(raw: string): string {
  const normalized = stripControlChars(raw).trim().split('\\').join('/');
  const parts = normalized.split('/').filter((part) => part.length > 0 && part !== '.' && part !== '..');
  return parts.join('/');
}

export function isBuiltinRigSource(input: RelativePathInput = {}): boolean {
  const fromSource = input.source && input.source.kind === 'path' ? (input.source.path || input.source.id) : input.source?.path;
  const candidatePath = input.path || fromSource;
  if (candidatePath && candidatePath.trim()) return false;
  const fileName = input.fileName || (isRecord(input.file) && typeof input.file.name === 'string' ? input.file.name : '');
  if (fileName) return false;
  return Boolean(input.source && input.source.kind === 'builtin');
}

/**
 * Builds `./<path>` or `./<file.name>` from workspace source metadata or `.pxsrig` file info.
 * Always relative (starts with `./`), never a leading slash or server endpoint path.
 */
export function buildRelativeRigPath(input: RelativePathInput = {}): string {
  const fromSource = input.source && input.source.kind === 'path' ? (input.source.path || input.source.id) : input.source?.path;
  const candidatePath = input.path || fromSource;
  if (candidatePath && candidatePath.trim()) {
    const cleaned = cleanRelative(candidatePath);
    if (cleaned) return `./${cleaned}`;
  }
  let fileName = input.fileName || '';
  if (!fileName && isRecord(input.file) && typeof input.file.name === 'string') fileName = input.file.name;
  if (fileName) {
    const base = basename(fileName);
    if (base) return `./${base}`;
  }
  const fallbackId = input.rigId || input.source?.id || 'rig';
  const cleanId = basename(fallbackId) || 'rig';
  return `./${/\.(pxsrig|json)$/i.test(cleanId) ? cleanId : `${cleanId}.pxsrig`}`;
}

/**
 * Integration source ref shared by Get Code, Details path row, and Use in Project:
 * `builtin:<id>` for built-in demo rigs, `./...` relative workspace/file path otherwise.
 */
export function buildRigSourceRef(input: RelativePathInput = {}): string {
  if (isBuiltinRigSource(input)) {
    const builtinId = sanitizeIdentifier(basename(input.rigId || input.source?.id || 'rig'), 64) || 'rig';
    return `builtin:${builtinId}`;
  }
  return buildRelativeRigPath(input);
}

export interface CodeSnippetInput extends RelativePathInput {
  rig?: RigBundle | null;
  id?: string;
  action?: string | null;
  direction?: string | null;
  palette?: string | null;
  outfit?: string | null;
  scale?: number | null;
}

export interface CodeSnippets {
  html: string;
  js: string;
  react: string;
  src: string;
}

export function buildCodeSnippets(input: CodeSnippetInput): CodeSnippets {
  const src = buildRigSourceRef(input);
  const id = sanitizeIdentifier(input.id || input.rig?.id || 'rig', 64) || 'rig';
  const action = sanitizeIdentifier(input.action || 'idle', 64) || 'idle';
  const direction = input.direction ? sanitizeIdentifier(input.direction, 16) || 'S' : 'S';
  const palette = sanitizeIdentifier(input.palette || DEFAULT_LUT, 64) || DEFAULT_LUT;
  const outfit = input.outfit ? sanitizeIdentifier(input.outfit, 64) || 'none' : 'none';
  const parsedScale = Number(input.scale);
  const scale = Number.isFinite(parsedScale) && parsedScale > 0 ? parsedScale : 4;

  const base = buildIntegrationSnippet({ id, action, direction, palette, outfit, scale, src });
  const react = [
    "import { definePxsRig } from 'pxs-gen/render-canvas2d';",
    '',
    'definePxsRig();',
    '',
    'export function CharacterPreview() {',
    '  return (',
    '    <pxs-rig',
    `      src=${JSON.stringify(src)}`,
    `      action=${JSON.stringify(action)}`,
    ...(input.direction ? [`      direction=${JSON.stringify(direction)}`] : []),
    `      palette=${JSON.stringify(palette)}`,
    `      outfit=${JSON.stringify(outfit)}`,
    `      scale={${scale}}`,
    '    />',
    '  );',
    '}',
  ].join('\n');

  return { html: base.html, js: base.js, react, src };
}

export interface CodeDrawerController {
  readonly isOpen: boolean;
  readonly activeTab: CodeTabId;
  openDrawer(): void;
  close(): void;
  toggle(): boolean;
  setTab(tab: CodeTabId): void;
  tabs(locale?: Locale): Array<{ id: CodeTabId; label: string; active: boolean }>;
  snippets(input: CodeSnippetInput): CodeSnippets;
  activeSnippet(input: CodeSnippetInput): string;
  copy(input: CodeSnippetInput): Promise<string>;
}

export function createCodeDrawer(options: {
  writeText?: (text: string) => Promise<unknown> | unknown;
} = {}): CodeDrawerController {
  let isOpen = false;
  let activeTab: CodeTabId = 'html';
  return {
    get isOpen() {
      return isOpen;
    },
    get activeTab() {
      return activeTab;
    },
    openDrawer() {
      isOpen = true;
    },
    close() {
      isOpen = false;
    },
    toggle() {
      isOpen = !isOpen;
      return isOpen;
    },
    setTab(tab) {
      if (tab === 'html' || tab === 'js' || tab === 'react') activeTab = tab;
    },
    tabs(locale: Locale = 'en-US') {
      return CODE_TABS.map((tab) => ({ id: tab.id, label: translate(locale, tab.labelKey), active: tab.id === activeTab }));
    },
    snippets(input) {
      return buildCodeSnippets(input);
    },
    activeSnippet(input) {
      return buildCodeSnippets(input)[activeTab];
    },
    async copy(input) {
      const text = buildCodeSnippets(input)[activeTab];
      const write = options.writeText || (typeof navigator !== 'undefined' && navigator.clipboard
        ? (value: string) => navigator.clipboard.writeText(value)
        : null);
      if (!write) throw new Error('Clipboard access is blocked by the host');
      await write(text);
      return text;
    },
  };
}
