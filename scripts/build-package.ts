/**
 * Emits the four publishable subpath trees to dist/ (or PXS_GEN_DIST_DIR) and
 * rewrites workspace specifiers and .ts relative extensions for external ESM consumption.
 */

import { copyFileSync, cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, parse, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CONFIG_PATH = join(REPO_ROOT, 'tsconfig.build.json');
const DIST_DIR_OVERRIDE = process.env.PXS_GEN_DIST_DIR;
const DIST_DIR = DIST_DIR_OVERRIDE
  ? resolve(DIST_DIR_OVERRIDE)
  : join(REPO_ROOT, 'dist');
if (DIST_DIR_OVERRIDE) {
  const repoRelative = relative(DIST_DIR, REPO_ROOT);
  const containsRepo = repoRelative === ''
    || (repoRelative !== '..' && !repoRelative.startsWith(`..${sep}`) && !isAbsolute(repoRelative));
  if (DIST_DIR === parse(DIST_DIR).root || containsRepo || basename(DIST_DIR) !== 'dist') {
    throw new Error(
      `unsafe PXS_GEN_DIST_DIR "${DIST_DIR}": choose a directory named "dist" that is not the filesystem root, repository root, or an ancestor of the repository`,
    );
  }
}
const SUBPATHS = ['protocol', 'pixel', 'runtime', 'render-canvas2d'] as const;

const parsed = ts.getParsedCommandLineOfConfigFile(CONFIG_PATH, {}, {
  ...ts.sys,
  onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
    throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
  },
});
if (!parsed) throw new Error(`failed to parse ${CONFIG_PATH}`);

rmSync(DIST_DIR, { recursive: true, force: true });
const program = ts.createProgram(parsed.fileNames, { ...parsed.options, outDir: DIST_DIR });
const emitResult = program.emit();
const diagnostics = ts.getPreEmitDiagnostics(program).concat(emitResult.diagnostics);
if (diagnostics.length > 0 || emitResult.emitSkipped) {
  const formatted = diagnostics.map((diagnostic) =>
    ts.formatDiagnostic(diagnostic, {
      getCurrentDirectory: () => REPO_ROOT,
      getCanonicalFileName: (name) => name,
      getNewLine: () => '\n',
    }),
  );
  throw new Error(`package build failed:\n${formatted.join('')}${emitResult.emitSkipped ? 'emit skipped' : ''}`);
}

function emittedFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...emittedFiles(full));
    else if (entry.name.endsWith('.js') || entry.name.endsWith('.d.ts')) out.push(full);
  }
  return out.sort();
}

const SPECIFIER_RE = /(['"])(@pxs-gen\/(?:protocol|pixel|runtime|render-canvas2d))(['"])/g;
const RELATIVE_TS_RE = /(['"])(\.[^'"\n]*?)\.ts(['"])/g;

for (const file of emittedFiles(DIST_DIR)) {
  const before = readFileSync(file, 'utf8');
  const after = before
    .replace(SPECIFIER_RE, (_match, open: string, specifier: string, close: string) =>
      `${open}pxs-gen/${specifier.slice('@pxs-gen/'.length)}${close}`)
    .replace(RELATIVE_TS_RE, (_match, open: string, path: string, close: string) =>
      `${open}${path}.js${close}`);
  if (after !== before) writeFileSync(file, after);
}

for (const name of SUBPATHS) {
  for (const suffix of ['index.js', 'index.d.ts']) {
    const expected = join(DIST_DIR, name, 'src', suffix);
    readFileSync(expected, 'utf8');
  }
}

cpSync(
  join(REPO_ROOT, 'packages', 'protocol', 'src', 'v2-assets'),
  join(DIST_DIR, 'protocol', 'src', 'v2-assets'),
  { recursive: true },
);

const VIEWER_ASSETS_DIR = join(REPO_ROOT, 'packages', 'viewer', 'assets');
const VIEWER_DIST_OVERRIDE = process.env.PXS_GEN_VIEWER_DIST_DIR;
if (!DIST_DIR_OVERRIDE || VIEWER_DIST_OVERRIDE) {
  const viewerDistDir = VIEWER_DIST_OVERRIDE
    ? resolve(VIEWER_DIST_OVERRIDE)
    : join(REPO_ROOT, 'packages', 'viewer', 'dist');
  rmSync(viewerDistDir, { recursive: true, force: true });
  mkdirSync(viewerDistDir, { recursive: true });
  cpSync(VIEWER_ASSETS_DIR, join(viewerDistDir, 'assets'), {
    recursive: true,
    filter: (source) => !source.endsWith('.d.ts'),
  });
  copyFileSync(join(VIEWER_ASSETS_DIR, 'index.html'), join(viewerDistDir, 'index.html'));
  for (const name of SUBPATHS) {
    cpSync(join(DIST_DIR, name), join(viewerDistDir, 'vendor', name), { recursive: true });
  }
}
