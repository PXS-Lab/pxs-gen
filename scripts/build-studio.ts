/**
 * Bundles the MCP Studio server (scripts/pxs-mcp-studio.mjs) and the shared
 * browser player + Pixel Atelier UI foundation (inlined into every UI HTML view).
 */

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, transform } from 'esbuild';
import { SHARED_TOKENS_CSS } from '../packages/studio/src/ui/tokens.ts';
import { WORKBENCH_CSS } from '../packages/studio/src/ui/workbench-css.ts';
import { SERVER_VERSION } from '../packages/studio/src/version.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const STUDIO_DIR = join(REPO_ROOT, 'packages', 'studio');
const UI_DIR = join(STUDIO_DIR, 'ui');
const CLI_DIST_DIR = join(STUDIO_DIR, 'dist');
const SERVER_ENTRY = join(STUDIO_DIR, 'src', 'server.ts');
const UI_SRC_DIR = join(STUDIO_DIR, 'src', 'ui');
const OUT_FILE = join(REPO_ROOT, 'scripts', 'pxs-mcp-studio.mjs');
const VFX_BANK_PATH = join(REPO_ROOT, 'packages', 'pipeline', 'vfx', 'vfx-bank.json');
const PLAYER_PLACEHOLDER = '<!-- __PXS_PLAYER__ -->';
const VERSION_TOKEN = '__PXS_VERSION__';
const VFX_BANK_TOKEN = '__PXS_VFX_BANK__';
const MCP_UI_VIEWS = new Set(['preview-card.html', 'studio.html', 'file-viewer.html']);
const CLI_UI_VIEWS = new Set(['cli-studio.html', 'standalone-template.html']);
const VFX_BANK_VIEWS = new Set(['file-viewer.html', 'cli-studio.html']);
const WORKBENCH_STYLE_VIEWS = new Set(['studio.html', 'file-viewer.html', 'cli-studio.html']);
const STANDALONE_REQUIRED_TOKENS = ['__PXS_TITLE__', '__PXS_BUNDLE_JSON__', '__PXS_VFX_BANK_JSON__'] as const;
const CHECK = process.argv.includes('--check');
const CLI_DIST = process.argv.includes('--cli-dist');
const MAX_PREVIEW_CARD_BYTES = 140 * 1024;
const MAX_UI_HTML_BYTES = 250 * 1024;

function fail(message: string): never {
  console.error(`build-studio: ${message}`);
  process.exit(1);
}

async function minifyInlineStyle(css: string, compatMode: 'preview' | 'studio' | 'none'): Promise<string> {
  const result = await transform(css, {
    loader: 'css',
    minify: true,
    legalComments: 'none',
    charset: 'utf8',
  });
  let out = result.code.trim();
  out = out.replace(/@media\s*\(prefers-reduced-motion:\s*reduce\)/g, '@media (prefers-reduced-motion: reduce)');
  if (compatMode === 'preview') {
    out = out.replace(/\}\s*/g, '}\n').trim();
  }
  return out.replace(/<\/style/gi, '<\\/style');
}

function minifyHtmlWhitespace(html: string): string {
  // Collapse inter-tag whitespace safely outside script/style/code/pre blocks.
  const preserved: string[] = [];
  const masked = html.replace(/<(script|style|code|pre)\b[^>]*>[\s\S]*?<\/\1>/gi, (m) => {
    const idx = preserved.push(m) - 1;
    return `<!--__PXS_MASK_${idx}__-->`;
  });
  const compact = masked.replace(/>\s+</g, '><').replace(/\n[ \t]+/g, ' ').trim();
  return compact.replace(/<!--__PXS_MASK_(\d+)__-->/g, (_m, i) => preserved[Number(i)]!);
}

async function minifyInlineScript(code: string): Promise<string> {
  const result = await transform(code, {
    loader: 'js',
    target: 'es2020',
    minify: true,
    legalComments: 'none',
    charset: 'utf8',
  });
  return result.code.trim().replace(/<\/script/gi, '<\\/script');
}

async function minifyInlineBlocks(html: string, name: string): Promise<string> {
  const compatMode = name === 'preview-card.html' ? 'preview' : (name === 'studio.html' ? 'studio' : 'none');
  const styleMatches = [...html.matchAll(/<style(\b[^>]*)>([\s\S]*?)<\/style>/gi)];
  let out = html;
  for (let i = styleMatches.length - 1; i >= 0; i--) {
    const match = styleMatches[i]!;
    const attrs = match[1] ?? '';
    const body = match[2] ?? '';
    const minified = await minifyInlineStyle(body, compatMode);
    const replacement = `<style${attrs}>${minified}</style>`;
    out = out.slice(0, match.index!) + replacement + out.slice(match.index! + match[0].length);
  }
  const scriptMatches = [...out.matchAll(/<script(\b[^>]*)>([\s\S]*?)<\/script>/gi)];
  for (let i = scriptMatches.length - 1; i >= 0; i--) {
    const match = scriptMatches[i]!;
    const attrs = match[1] ?? '';
    if (/\bsrc\s*=/i.test(attrs)) continue;
    const body = match[2] ?? '';
    if (!body.trim()) continue;
    const minified = await minifyInlineScript(body);
    const replacement = `<script${attrs}>${minified}</script>`;
    out = out.slice(0, match.index!) + replacement + out.slice(match.index! + match[0].length);
  }
  return out;
}

type ExportSpec = Record<string, readonly string[]>;

function buildExportStatements(spec: ExportSpec): string[] {
  return Object.entries(spec).map(([modulePath, names]) => {
    if (modulePath === './index.ts' || modulePath.endsWith('/index.ts')) {
      fail(`UI export bundle must import directly from source modules, not ${modulePath}`);
    }
    if (names.length === 0) fail(`UI export spec for ${modulePath} must list at least one export`);
    return `export { ${names.join(', ')} } from '${modulePath}';`;
  });
}

function exportedNameSet(spec: ExportSpec): Set<string> {
  const names = new Set<string>();
  for (const list of Object.values(spec)) {
    for (const name of list) names.add(name);
  }
  return names;
}

function extractInlineScriptBodies(html: string): string[] {
  const bodies: string[] = [];
  for (const match of html.matchAll(/<script(\b[^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = match[1] ?? '';
    if (/\bsrc\s*=/i.test(attrs)) continue;
    bodies.push(match[2] ?? '');
  }
  return bodies;
}

function verifyViewGlobalUsage(name: string, source: string, allowedExports: Set<string>): void {
  const scripts = extractInlineScriptBodies(source);
  const uncheckedPattern = /(?:UI|PXSStudioUI|PXSPlayer)\[|\{[^}]*\}\s*=\s*(?:UI|PXSStudioUI|PXSPlayer)\b/;
  const refPattern = /\b(?:UI|PXSStudioUI|PXSPlayer)\.([A-Za-z_$][A-Za-z0-9_$]*)\b/g;
  const missing = new Set<string>();
  for (const body of scripts) {
    const unchecked = body.match(uncheckedPattern);
    if (unchecked) {
      fail(`${name} uses unchecked bracket/destructured global access: ${unchecked[0]}`);
    }
    for (const match of body.matchAll(refPattern)) {
      const symbol = match[1]!;
      if (!allowedExports.has(symbol)) missing.add(symbol);
    }
  }
  if (missing.size > 0) {
    fail(`${name} references UI global symbol(s) missing from its export bundle: ${[...missing].sort().join(', ')}`);
  }
}

function compactInlineVfxBank(bank: Record<string, unknown>): Record<string, unknown> {
  const rawAssets = bank.assets as Record<string, unknown>;
  const assets: Record<string, unknown> = {};
  for (const [assetId, rawAsset] of Object.entries(rawAssets)) {
    if (rawAsset === null || typeof rawAsset !== 'object' || Array.isArray(rawAsset)) {
      assets[assetId] = rawAsset;
      continue;
    }
    const asset: Record<string, unknown> = { ...(rawAsset as Record<string, unknown>) };
    delete asset.schemaVersion;
    if (asset.strip !== null && typeof asset.strip === 'object' && !Array.isArray(asset.strip)) {
      const strip: Record<string, unknown> = { ...(asset.strip as Record<string, unknown>) };
      delete strip.groups;
      if (strip.luts !== null && typeof strip.luts === 'object' && !Array.isArray(strip.luts)) {
        const luts: Record<string, unknown> = { ...(strip.luts as Record<string, unknown>) };
        if (
          Object.prototype.hasOwnProperty.call(luts, 'original')
          && Array.isArray(strip.palette)
          && JSON.stringify(luts.original) === JSON.stringify(strip.palette)
        ) {
          delete luts.original;
        }
        if (Object.keys(luts).length === 0) {
          delete strip.luts;
        } else {
          strip.luts = luts;
        }
      }
      asset.strip = strip;
    }
    assets[assetId] = asset;
  }
  return { schemaVersion: 'vfx-bank/1', assets };
}

// Browser IIFEs import exact named exports directly from source modules
// (never via ./index.ts) so tokens.ts CSS and unused exports never bloat <script>.
const CORE_UI_EXPORTS: ExportSpec = {
  './player.ts': ['MAX_ZOOM', 'RigPlayer', 'clampZoom', 'computeViewport', 'directionMirrorSource'],
  './i18n.ts': ['actionDisplayName', 'createI18n', 'resolveLocale', 'rigDisplayTitle', 'translate'],
  './stage.ts': ['applyStageToElement', 'computeShoeSoleBaseline', 'createStageModel', 'defaultStageMaterial'],
  './gating.ts': ['buildMotionModel'],
  './code-drawer.ts': ['buildRigSourceRef', 'createCodeDrawer', 'isBuiltinRigSource'],
  './bridge.ts': ['buildUserMessagePayload', 'canSendChatMessage', 'createBridge', 'sanitizeIdentifier'],
  './refine.ts': ['createRefineComposer'],
  './shortcuts.ts': ['resolveShortcutAction'],
};

const WORKBENCH_UI_EXPORTS: ExportSpec = {
  './player.ts': ['RigPlayer', 'decodeBase64Text'],
  './i18n.ts': ['createI18n', 'markUntranslated', 'resolveLocale', 'translate'],
  './stage.ts': ['createStageModel', 'defaultStageMaterial'],
  './code-drawer.ts': ['createCodeDrawer'],
  './bridge.ts': ['buildUserMessagePayload', 'createBridge', 'isHostWritableContext', 'sanitizeIdentifier'],
  './details.ts': ['buildDetailsSpecs', 'buildShortcutHints', 'createDetailsPopover'],
  './atelier.ts': ['copyTextWithFallback'],
  './thumbs.ts': ['renderRigThumbnailCanvas'],
  './hub-data.ts': ['STARTER_TEMPLATE_SPECS'],
  './workbench.ts': ['createWorkbench'],
};

const STUDIO_UI_EXPORTS: ExportSpec = {
  './player.ts': ['MAX_ZOOM', 'RigPlayer', 'buildFramePlan', 'buildVfxBindJson', 'clampZoom', 'decodeVfxAsset', 'renderFramePlan'],
  './i18n.ts': ['createI18n', 'markUntranslated', 'paletteDisplayName', 'resolveLocale', 'rigDisplayTitle', 'translate'],
  './stage.ts': ['createStageModel', 'defaultStageMaterial'],
  './code-drawer.ts': ['buildRigSourceRef', 'createCodeDrawer', 'isBuiltinRigSource'],
  './bridge.ts': ['buildUserMessagePayload', 'canSendChatMessage', 'createBridge', 'sanitizeIdentifier'],
  './details.ts': ['buildDetailsSpecs', 'buildShortcutHints', 'createDetailsPopover'],
  './refine.ts': ['createRefineComposer'],
  './atelier.ts': ['copyTextWithFallback', 'formatJsonCompact'],
  './thumbs.ts': ['renderRigThumbnailCanvas'],
  './hub-data.ts': [
    'ACTION_CATEGORY_SPECS',
    'HUB_SKILLS',
    'MODULAR_RECIPE_SPECS',
    'PERSPECTIVE_LABELS',
    'PIPELINE_SPECS',
    'SHARED_LUT_STRIPS',
    'STARTER_DIRECTION_GROUPS',
    'STARTER_TEMPLATE_SPECS',
    'VFX_FILTER_KEYS',
    'buildModularPrompt',
    'buildStarterPrompt',
    'vfxDisplayName',
    'vfxMatchesFilter',
  ],
  './workbench.ts': ['createWorkbench'],
};

const VIEW_EXPORT_SPECS: Record<string, ExportSpec> = {
  'preview-card.html': CORE_UI_EXPORTS,
  'file-viewer.html': WORKBENCH_UI_EXPORTS,
  'cli-studio.html': WORKBENCH_UI_EXPORTS,
  'standalone-template.html': WORKBENCH_UI_EXPORTS,
  'studio.html': STUDIO_UI_EXPORTS,
};

async function buildUiBundle(spec: ExportSpec, label: string): Promise<string> {
  const exportsList = buildExportStatements(spec);
  const result = await build({
    stdin: {
      resolveDir: UI_SRC_DIR,
      loader: 'ts',
      contents: `${exportsList.join('\n')}\n`,
    },
    bundle: true,
    platform: 'browser',
    format: 'iife',
    globalName: 'PXSStudioUI',
    footer: { js: 'globalThis.PXSPlayer = PXSStudioUI;' },
    target: ['es2020'],
    write: false,
    legalComments: 'none',
    charset: 'utf8',
    minify: true,
  });
  const text = result.outputFiles?.[0]?.text;
  if (typeof text !== 'string' || text.length === 0) {
    fail(`${label} UI build produced no output`);
  }
  return text;
}

const coreUiBundle = await buildUiBundle(CORE_UI_EXPORTS, 'core');
const workbenchUiBundle = await buildUiBundle(WORKBENCH_UI_EXPORTS, 'workbench');
const studioUiBundle = await buildUiBundle(STUDIO_UI_EXPORTS, 'studio');
const coreScriptTag = `<script>${coreUiBundle.replace(/<\/script/gi, '<\\/script')}</script>`;
const workbenchScriptTag = `<script>${workbenchUiBundle.replace(/<\/script/gi, '<\\/script')}</script>`;
const studioScriptTag = `<script>${studioUiBundle.replace(/<\/script/gi, '<\\/script')}</script>`;
const viewScriptTags: Record<string, string> = {
  'preview-card.html': coreScriptTag,
  'file-viewer.html': workbenchScriptTag,
  'cli-studio.html': workbenchScriptTag,
  'standalone-template.html': workbenchScriptTag,
  'studio.html': studioScriptTag,
};
const safeSharedCss = await minifyInlineStyle(SHARED_TOKENS_CSS, 'none');
const safeWorkbenchCss = await minifyInlineStyle(WORKBENCH_CSS, 'none');
const sharedStyleTag = `<style id="pxs-atelier-shared">${safeSharedCss}</style>`;
const workbenchStyleTag = `<style id="pxs-workbench-css">${safeWorkbenchCss}</style>`;

let rawVfxBankJson: string | undefined;
let vfxBankJson: string | undefined;
try {
  const bank: unknown = JSON.parse(readFileSync(VFX_BANK_PATH, 'utf8'));
  if (bank === null || typeof bank !== 'object' || Array.isArray(bank)) {
    fail('vfx-bank.json must be a JSON object');
  }
  const record = bank as Record<string, unknown>;
  if (record.schemaVersion !== 'vfx-bank/1' || record.assets === null || typeof record.assets !== 'object' || Array.isArray(record.assets)) {
    fail('vfx-bank.json must use schemaVersion "vfx-bank/1" with an assets object');
  }
  rawVfxBankJson = JSON.stringify(bank).replace(/</g, '\\u003c');
  vfxBankJson = JSON.stringify(compactInlineVfxBank(record)).replace(/</g, '\\u003c');
} catch (error) {
  fail(`unable to read vfx-bank.json: ${error instanceof Error ? error.message : String(error)}`);
}
if (rawVfxBankJson === undefined || vfxBankJson === undefined) fail('vfx-bank.json could not be loaded');
const loadedRawVfxBankJson: string = rawVfxBankJson;
const loadedVfxBankJson: string = vfxBankJson;

if (CLI_DIST) {
  const cliSizes: string[] = [];
  if (!CHECK) mkdirSync(CLI_DIST_DIR, { recursive: true });
  for (const name of [...CLI_UI_VIEWS].sort()) {
    const source = readFileSync(join(UI_DIR, name), 'utf8');
    if (!source.includes(PLAYER_PLACEHOLDER)) fail(`${name} is missing the player placeholder`);
    const spec = VIEW_EXPORT_SPECS[name];
    if (!spec) fail(`no UI export bundle configured for ${name}`);
    verifyViewGlobalUsage(name, source, exportedNameSet(spec));
    const scriptTag = viewScriptTags[name]!;
    const wantsVfxBank = VFX_BANK_VIEWS.has(name);
    if (wantsVfxBank && !source.includes(VFX_BANK_TOKEN)) fail(`${name} is missing the VFX bank token`);
    if (name === 'cli-studio.html' && !source.includes(VERSION_TOKEN)) fail(`${name} is missing the version token`);
    if (name === 'standalone-template.html') {
      for (const token of STANDALONE_REQUIRED_TOKENS) {
        if (!source.includes(token)) fail(`${name} is missing required placeholder ${token}`);
      }
      if (source.includes('"vfx-bank/1"') || source.includes(VFX_BANK_TOKEN)) {
        fail(`${name} must not inline canonical vfx-bank/1`);
      }
    }

    const rawMinified = await minifyInlineBlocks(source, name);
    const minifiedSource = minifyHtmlWhitespace(rawMinified);
    if (!minifiedSource.includes(PLAYER_PLACEHOLDER)) fail(`${name} lost player placeholder during minification`);
    if (wantsVfxBank && !minifiedSource.includes(VFX_BANK_TOKEN)) fail(`${name} lost VFX bank token during minification`);
    if (name === 'standalone-template.html') {
      for (const token of STANDALONE_REQUIRED_TOKENS) {
        if (!minifiedSource.includes(token)) fail(`${name} lost placeholder ${token} during minification`);
      }
    }

    let composed = minifiedSource
      .replace(PLAYER_PLACEHOLDER, () => scriptTag)
      .replaceAll(VFX_BANK_TOKEN, () => (wantsVfxBank ? loadedVfxBankJson : 'null'));
    if (name === 'cli-studio.html') {
      composed = composed.replaceAll(VERSION_TOKEN, () => JSON.stringify(SERVER_VERSION));
    }
    const styleTags = `${sharedStyleTag}\n${workbenchStyleTag}`;
    const withSharedStyle = composed.includes('</head>')
      ? composed.replace('</head>', () => `${styleTags}\n</head>`)
      : `${styleTags}\n${composed}`;

    if (/https?:\/\//i.test(withSharedStyle)) fail(`${name} contains an external http(s) URL`);
    if (
      name === 'standalone-template.html'
      && (withSharedStyle.includes(loadedRawVfxBankJson) || withSharedStyle.includes(loadedVfxBankJson) || withSharedStyle.includes('"schemaVersion":"vfx-bank/1"'))
    ) {
      fail(`${name} output must not inline canonical vfx-bank/1`);
    }

    const outPath = join(CLI_DIST_DIR, name);
    const bytes = Buffer.byteLength(withSharedStyle, 'utf8');
    if (CHECK) {
      let existing: string | null = null;
      try {
        existing = readFileSync(outPath, 'utf8');
      } catch {
        existing = null;
      }
      if (existing === null) fail(`${relative(REPO_ROOT, outPath)} is missing; run node scripts/build-studio.ts --cli-dist`);
      if (existing !== withSharedStyle) fail(`${relative(REPO_ROOT, outPath)} is stale; run node scripts/build-studio.ts --cli-dist`);
    } else {
      writeFileSync(outPath, withSharedStyle, 'utf8');
    }
    cliSizes.push(`${name} ${bytes} B`);
  }
  const verb = CHECK ? 'Checked' : 'Built';
  console.log(`${verb} ${relative(REPO_ROOT, CLI_DIST_DIR)} (${cliSizes.join(', ')})`);
  process.exit(0);
}

const uiHtml: Record<string, string> = {};
const uiSizes: string[] = [];
for (const name of readdirSync(UI_DIR).filter((entry) => entry.endsWith('.html') && MCP_UI_VIEWS.has(entry)).sort()) {
  const source = readFileSync(join(UI_DIR, name), 'utf8');
  if (!source.includes(PLAYER_PLACEHOLDER)) fail(`${name} is missing the player placeholder`);
  if (!source.includes(VERSION_TOKEN)) fail(`${name} is missing the version token`);
  const spec = VIEW_EXPORT_SPECS[name];
  if (!spec) fail(`no UI export bundle configured for ${name}`);
  verifyViewGlobalUsage(name, source, exportedNameSet(spec));
  const wantsVfxBank = VFX_BANK_VIEWS.has(name);
  if (wantsVfxBank && !source.includes(VFX_BANK_TOKEN)) fail(`${name} is missing the VFX bank token`);
  if (!wantsVfxBank && (source.includes(VFX_BANK_TOKEN) || source.includes('"vfx-bank/1"'))) {
    fail(`${name} must not reference ${VFX_BANK_TOKEN} or inline vfx-bank/1`);
  }

  // Keep preview-card.html HTML untouched byte-for-byte.
  const rawMinified = await minifyInlineBlocks(source, name);
  const minifiedSource = name === 'preview-card.html' ? rawMinified : minifyHtmlWhitespace(rawMinified);
  if (!minifiedSource.includes(PLAYER_PLACEHOLDER)) fail(`${name} lost player placeholder during minification`);
  if (!minifiedSource.includes(VERSION_TOKEN)) fail(`${name} lost version token during minification`);
  if (wantsVfxBank && !minifiedSource.includes(VFX_BANK_TOKEN)) fail(`${name} lost VFX bank token during minification`);

  const scriptTag = viewScriptTags[name]!;
  const composed = minifiedSource
    .replace(PLAYER_PLACEHOLDER, () => scriptTag)
    .replaceAll(VFX_BANK_TOKEN, () => (wantsVfxBank ? loadedVfxBankJson : 'null'));
  const styleTags = WORKBENCH_STYLE_VIEWS.has(name) ? `${sharedStyleTag}\n${workbenchStyleTag}` : sharedStyleTag;
  const withSharedStyle = composed.includes('</head>')
    ? composed.replace('</head>', () => `${styleTags}\n</head>`)
    : `${styleTags}\n${composed}`;

  if (!wantsVfxBank && (withSharedStyle.includes(VFX_BANK_TOKEN) || withSharedStyle.includes('"vfx-bank/1"'))) {
    fail(`${name} output must not contain ${VFX_BANK_TOKEN} or "vfx-bank/1"`);
  }

  const bytes = Buffer.byteLength(withSharedStyle, 'utf8');
  const maxBytes = name === 'preview-card.html' ? MAX_PREVIEW_CARD_BYTES : MAX_UI_HTML_BYTES;
  if (bytes >= maxBytes) {
    fail(`${name} exceeds the ${Math.round(maxBytes / 1024)} KB UI resource budget (${bytes} bytes)`);
  }
  if (/https?:\/\//i.test(withSharedStyle)) fail(`${name} contains an external http(s) URL`);
  uiHtml[name] = withSharedStyle;
  uiSizes.push(`${name} ${bytes} B`);
}

const result = await build({
  entryPoints: [SERVER_ENTRY],
  outfile: OUT_FILE,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  write: false,
  metafile: true,
  legalComments: 'none',
  charset: 'utf8',
  define: {
    __PXS_UI_HTML__: JSON.stringify(uiHtml),
  },
});

const output = result.outputFiles?.[0]?.text;
if (typeof output !== 'string' || output.length === 0) {
  fail('esbuild produced no server output');
}

const metafile = result.metafile;
if (!metafile) fail('esbuild did not return a metafile');
const specifiers = new Set<string>();
for (const outputInfo of Object.values(metafile.outputs)) {
  for (const entry of outputInfo.imports || []) {
    specifiers.add(entry.path);
  }
}
const bareImports = [...specifiers].filter((specifier) => !specifier.startsWith('node:'));
if (bareImports.length > 0) {
  fail(`bundle contains non-node: imports: ${bareImports.join(', ')}`);
}

const importSummary = [...specifiers].sort().join(', ') || 'none';
const summary =
  `(${Buffer.byteLength(output, 'utf8')} bytes, ` +
  `${Object.keys(uiHtml).length} UI asset(s): [${uiSizes.join(', ')}], ` +
  `core UI ${Buffer.byteLength(coreUiBundle, 'utf8')} B, wb UI ${Buffer.byteLength(workbenchUiBundle, 'utf8')} B, studio UI ${Buffer.byteLength(studioUiBundle, 'utf8')} B, ` +
  `vfx ${Buffer.byteLength(loadedVfxBankJson, 'utf8')} B, shared CSS ${Buffer.byteLength(safeSharedCss, 'utf8')} B, wb CSS ${Buffer.byteLength(safeWorkbenchCss, 'utf8')} B, ` +
  `imports: ${importSummary})`;
if (CHECK) {
  let existing: string | null = null;
  try {
    existing = readFileSync(OUT_FILE, 'utf8');
  } catch {
    existing = null;
  }
  if (existing === null) fail(`${relative(REPO_ROOT, OUT_FILE)} is missing; run node scripts/build-studio.ts`);
  if (existing !== output) fail(`${relative(REPO_ROOT, OUT_FILE)} is stale; run node scripts/build-studio.ts`);
  console.log(`Checked ${relative(REPO_ROOT, OUT_FILE)} is up to date ${summary}`);
} else {
  writeFileSync(OUT_FILE, output, 'utf8');
  console.log(`Built ${relative(REPO_ROOT, OUT_FILE)} ${summary}`);
}
