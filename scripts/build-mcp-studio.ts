/**
 * Bundles the MCP Studio server (scripts/pxs-mcp-studio.mjs) and the shared
 * browser player + Pixel Atelier UI foundation (inlined into every UI HTML view).
 */

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { SHARED_TOKENS_CSS } from '../packages/mcp-studio/src/ui/tokens.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const STUDIO_DIR = join(REPO_ROOT, 'packages', 'mcp-studio');
const UI_DIR = join(STUDIO_DIR, 'ui');
const SERVER_ENTRY = join(STUDIO_DIR, 'src', 'server.ts');
const UI_SRC_DIR = join(STUDIO_DIR, 'src', 'ui');
const OUT_FILE = join(REPO_ROOT, 'scripts', 'pxs-mcp-studio.mjs');
const VFX_BANK_PATH = join(REPO_ROOT, 'packages', 'viewer', 'assets', 'vfx-bank.json');
const PLAYER_PLACEHOLDER = '<!-- __PXS_PLAYER__ -->';
const VERSION_TOKEN = '__PXS_VERSION__';
const VFX_BANK_TOKEN = '__PXS_VFX_BANK__';
const CHECK = process.argv.includes('--check');
// G6 contract (viewer-and-slot-calibration spec + tools-resources.test.ts): each ui:// HTML stays under 250 KB.
const MAX_UI_HTML_BYTES = 250 * 1024;

function fail(message: string): never {
  console.error(`build-mcp-studio: ${message}`);
  process.exit(1);
}

// One IIFE provides both PXSPlayer (legacy/global player namespace) and PXSStudioUI
// (Pixel Atelier shared helpers) with a single copy of player.ts code.
const sharedUiResult = await build({
  stdin: {
    resolveDir: UI_SRC_DIR,
    loader: 'ts',
    contents: "export * from './index.ts';\nexport * from './player.ts';\n",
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
const sharedUiBundle = sharedUiResult.outputFiles?.[0]?.text;
if (typeof sharedUiBundle !== 'string' || sharedUiBundle.length === 0) {
  fail('shared UI build produced no output');
}
const safeSharedUiBundle = sharedUiBundle.replace(/<\/script/gi, '<\\/script');
const safeSharedCss = SHARED_TOKENS_CSS.replace(/<\/style/gi, '<\\/style');
const sharedStyleTag = `<style id="pxs-atelier-shared">\n${safeSharedCss}\n</style>`;
const sharedScriptTag = `<script>\n${safeSharedUiBundle}\n</script>`;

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
  vfxBankJson = JSON.stringify(bank).replace(/</g, '\\u003c');
} catch (error) {
  fail(`unable to read vfx-bank.json: ${error instanceof Error ? error.message : String(error)}`);
}
if (vfxBankJson === undefined) fail('vfx-bank.json could not be loaded');

const uiHtml: Record<string, string> = {};
for (const name of readdirSync(UI_DIR).filter((entry) => entry.endsWith('.html')).sort()) {
  const source = readFileSync(join(UI_DIR, name), 'utf8');
  if (!source.includes(PLAYER_PLACEHOLDER)) fail(`${name} is missing the player placeholder`);
  if (!source.includes(VERSION_TOKEN)) fail(`${name} is missing the version token`);
  if (name === 'studio.html' && !source.includes(VFX_BANK_TOKEN)) fail(`${name} is missing the VFX bank token`);
  const composed = source
    .replace(PLAYER_PLACEHOLDER, () => sharedScriptTag)
    .replaceAll(VFX_BANK_TOKEN, () => vfxBankJson);
  const withSharedStyle = composed.includes('</head>')
    ? composed.replace('</head>', () => `${sharedStyleTag}\n</head>`)
    : `${sharedStyleTag}\n${composed}`;
  const bytes = Buffer.byteLength(withSharedStyle, 'utf8');
  if (bytes >= MAX_UI_HTML_BYTES) fail(`${name} exceeds the 250 KB UI resource budget (${bytes} bytes)`);
  if (/https?:\/\//i.test(withSharedStyle)) fail(`${name} contains an external http(s) URL`);
  uiHtml[name] = withSharedStyle;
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
  `${Object.keys(uiHtml).length} UI asset(s), shared UI (incl. player) ${Buffer.byteLength(sharedUiBundle, 'utf8')} bytes, ` +
  `imports: ${importSummary})`;
if (CHECK) {
  let existing: string | null = null;
  try {
    existing = readFileSync(OUT_FILE, 'utf8');
  } catch {
    existing = null;
  }
  if (existing === null) fail(`${relative(REPO_ROOT, OUT_FILE)} is missing; run node scripts/build-mcp-studio.ts`);
  if (existing !== output) fail(`${relative(REPO_ROOT, OUT_FILE)} is stale; run node scripts/build-mcp-studio.ts`);
  console.log(`Checked ${relative(REPO_ROOT, OUT_FILE)} is up to date ${summary}`);
} else {
  writeFileSync(OUT_FILE, output, 'utf8');
  console.log(`Built ${relative(REPO_ROOT, OUT_FILE)} ${summary}`);
}
