import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { RigCharacterBundle, VfxBank } from '@pxs-gen/runtime';

export interface PreviewHtmlOptions {
  bundle: RigCharacterBundle;
  vfxBank?: VfxBank;
  title?: string;
  /** Optional explicit template path (defaults to built standalone-template.html). */
  templatePath?: string;
}

const STUDIO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const STANDALONE_TEMPLATE_NAME = 'standalone-template.html';
const PLACEHOLDER_RE = /__PXS_TITLE__|__PXS_BUNDLE_JSON__|__PXS_VFX_BANK_JSON__/g;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/http:\/\//gi, 'http&#58;//')
    .replace(/https:\/\//gi, 'https&#58;//');
}

/**
 * Serializes JSON for an inline script, escaping characters that could break
 * out of `<script>`, start an HTML comment, split JS lines, or expose URLs.
 */
function scriptJson(value: unknown): string {
  return (JSON.stringify(value) ?? 'null')
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
    .replace(/http:\/\//gi, 'http\\u003a//')
    .replace(/https:\/\//gi, 'https\\u003a//');
}

function resolveStandaloneTemplatePath(override?: string): string {
  if (override !== undefined) return resolve(override);
  const candidates = [
    join(STUDIO_ROOT, STANDALONE_TEMPLATE_NAME),
    join(STUDIO_ROOT, 'dist', STANDALONE_TEMPLATE_NAME),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error(
    `standalone preview template not found at ${join(STUDIO_ROOT, 'dist', STANDALONE_TEMPLATE_NAME)}; run "node scripts/build-studio.ts --cli-dist"`,
  );
}

export function previewTitle(bundle: RigCharacterBundle, title?: string): string {
  return title ?? `${bundle.id} preview`;
}

/** Renders one self-contained Pixel Atelier v2 HTML document with embedded rig and optional VFX bank. */
export function renderPreviewHtml(options: PreviewHtmlOptions): string {
  const { bundle } = options;
  const title = previewTitle(bundle, options.title);
  const vfxBank = options.vfxBank ?? bundle.vfxBank ?? null;
  const template = readFileSync(resolveStandaloneTemplatePath(options.templatePath), 'utf8');
  const replacements: Record<string, string> = {
    __PXS_TITLE__: escapeHtml(title),
    __PXS_BUNDLE_JSON__: scriptJson(bundle),
    __PXS_VFX_BANK_JSON__: scriptJson(vfxBank),
  };
  return template.replace(PLACEHOLDER_RE, (token) => replacements[token]!);
}
