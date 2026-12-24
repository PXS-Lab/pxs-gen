/**
 * Bundles the MCP Studio server (scripts/pxs-mcp-studio.mjs) and the shared
 * browser player (inlined into every UI HTML view).
 */

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { SERVER_VERSION } from '../packages/mcp-studio/src/version.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const STUDIO_DIR = join(REPO_ROOT, 'packages', 'mcp-studio');
const UI_DIR = join(STUDIO_DIR, 'ui');
const SERVER_ENTRY = join(STUDIO_DIR, 'src', 'server.ts');
const PLAYER_ENTRY = join(STUDIO_DIR, 'src', 'ui', 'player.ts');
const OUT_FILE = join(REPO_ROOT, 'scripts', 'pxs-mcp-studio.mjs');
const VFX_BANK_PATH = join(REPO_ROOT, 'packages', 'viewer', 'assets', 'vfx-bank.json');
const PLAYER_PLACEHOLDER = '<!-- __PXS_PLAYER__ -->';
const VERSION_TOKEN = '__PXS_VERSION__';
const VFX_BANK_TOKEN = '__PXS_VFX_BANK__';
const CHECK = process.argv.includes('--check');

function fail(message: string): never {
  console.error(`build-mcp-studio: ${message}`);
  process.exit(1);
}

const playerResult = await build({
  entryPoints: [PLAYER_ENTRY],
  bundle: true,
  platform: 'browser',
  format: 'iife',
  globalName: 'PXSPlayer',
  target: ['es2020'],
  write: false,
  legalComments: 'none',
  charset: 'utf8',
  minify: false,
});
const playerBundle = playerResult.outputFiles?.[0]?.text;
if (typeof playerBundle !== 'string' || playerBundle.length === 0) {
  fail('player build produced no output');
}
const safePlayerBundle = playerBundle.replace(/<\/script/gi, '<\\/script');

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
  uiHtml[name] = source
    .replace(PLAYER_PLACEHOLDER, () => `<script>\n${safePlayerBundle}\n</script>`)
    .replaceAll(VERSION_TOKEN, JSON.stringify(SERVER_VERSION))
    .replaceAll(VFX_BANK_TOKEN, () => vfxBankJson);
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
  `${Object.keys(uiHtml).length} UI asset(s), player ${Buffer.byteLength(playerBundle, 'utf8')} bytes, ` +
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
