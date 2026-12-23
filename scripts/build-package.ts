/**
 * Emits the root package barrel and core subpath trees to dist/ (or PXS_GEN_DIST_DIR)
 * and rewrites workspace specifiers and .ts relative extensions for external ESM consumption.
 */

import {
  copyFileSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, isAbsolute, join, parse, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';
import ts from 'typescript';

import { CORE_SUBPATHS } from './release-packages.ts';

const REPO_ROOT = realpathSync(resolve(dirname(fileURLToPath(import.meta.url)), '..'));
const CONFIG_PATH = join(REPO_ROOT, 'tsconfig.build.json');
const APPROVED_REPO_OUTPUTS = new Set([
  join(REPO_ROOT, 'dist'),
  join(REPO_ROOT, 'packages', 'viewer', 'dist'),
]);

function canonicalPath(path: string): string {
  let existing = path;
  const suffix: string[] = [];
  while (!existsSync(existing)) {
    const parent = dirname(existing);
    if (parent === existing) return path;
    suffix.unshift(basename(existing));
    existing = parent;
  }
  return join(realpathSync(existing), ...suffix);
}

function isSymlink(path: string): boolean {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch (error) {
    if (
      error instanceof Error &&
      'code' in error &&
      (error.code === 'ENOENT' || error.code === 'ENOTDIR')
    ) {
      return false;
    }
    throw error;
  }
}

function isWithin(parent: string, child: string): boolean {
  const rel = relative(parent, child);
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel));
}

function validateOutputDir(envName: string, dir: string): void {
  if (
    dir === parse(dir).root ||
    isWithin(dir, REPO_ROOT) ||
    basename(dir) !== 'dist' ||
    (isWithin(REPO_ROOT, dir) && !APPROVED_REPO_OUTPUTS.has(dir))
  ) {
    throw new Error(
      `unsafe ${envName} "${dir}": choose a disposable directory named "dist" outside repository sources`,
    );
  }
}

function resolveOutputDir(envName: string, override: string | undefined, defaultDir: string): string {
  const requested = override ? resolve(override) : defaultDir;
  if (isSymlink(requested)) {
    throw new Error(`unsafe ${envName} "${requested}": output directory must not be a symlink`);
  }
  const dir = canonicalPath(requested);
  if (!override && dir !== requested) {
    throw new Error(
      `unsafe ${envName} "${requested}": default output directory must not be redirected by a symlink`,
    );
  }
  validateOutputDir(envName, dir);
  return dir;
}

const DIST_DIR_OVERRIDE = process.env.PXS_GEN_DIST_DIR;
const DIST_DIR = resolveOutputDir('PXS_GEN_DIST_DIR', DIST_DIR_OVERRIDE, join(REPO_ROOT, 'dist'));

const VIEWER_ASSETS_DIR = join(REPO_ROOT, 'packages', 'viewer', 'assets');
const VIEWER_DIST_OVERRIDE = process.env.PXS_GEN_VIEWER_DIST_DIR;
const BUILD_VIEWER_DIST = !DIST_DIR_OVERRIDE || Boolean(VIEWER_DIST_OVERRIDE);
const VIEWER_DIST_DIR = resolveOutputDir(
  'PXS_GEN_VIEWER_DIST_DIR',
  VIEWER_DIST_OVERRIDE,
  join(REPO_ROOT, 'packages', 'viewer', 'dist'),
);
if (isWithin(DIST_DIR, VIEWER_DIST_DIR) || isWithin(VIEWER_DIST_DIR, DIST_DIR)) {
  throw new Error(
    `unsafe build output roots: PXS_GEN_DIST_DIR "${DIST_DIR}" and PXS_GEN_VIEWER_DIST_DIR "${VIEWER_DIST_DIR}" must not coincide or be nested`,
  );
}

const parsed = ts.getParsedCommandLineOfConfigFile(CONFIG_PATH, {}, {
  ...ts.sys,
  onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
    throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
  },
});
if (!parsed) throw new Error(`failed to parse ${CONFIG_PATH}`);

rmSync(DIST_DIR, { recursive: true, force: true });
const program = ts.createProgram(parsed.fileNames, { ...parsed.options, outDir: DIST_DIR, removeComments: true });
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

// esbuild's ESM output expands bare re-exports into import + export; collapse
// modules whose only statements are those re-exports back to `export ... from`.
function compactReexports(code: string): string {
  const source = ts.createSourceFile('emitted.js', code, ts.ScriptTarget.ES2023, true, ts.ScriptKind.JS);
  const imported = new Map<string, { specifier: string; original: string }>();
  let exported: ts.ExportDeclaration | undefined;
  for (const statement of source.statements) {
    if (
      ts.isImportDeclaration(statement) &&
      ts.isStringLiteral(statement.moduleSpecifier) &&
      statement.importClause
    ) {
      const clause = statement.importClause;
      if (clause.name || clause.isTypeOnly || !clause.namedBindings || !ts.isNamedImports(clause.namedBindings)) {
        return code;
      }
      for (const element of clause.namedBindings.elements) {
        if (element.isTypeOnly) return code;
        imported.set(element.name.text, {
          specifier: statement.moduleSpecifier.text,
          original: element.propertyName?.text ?? element.name.text,
        });
      }
    } else if (
      ts.isExportDeclaration(statement) &&
      !statement.moduleSpecifier &&
      !statement.isTypeOnly &&
      statement.exportClause &&
      ts.isNamedExports(statement.exportClause) &&
      !exported
    ) {
      exported = statement;
    } else if (!ts.isEmptyStatement(statement)) {
      return code;
    }
  }
  const exportClause = exported?.exportClause;
  if (!exported || !exportClause || !ts.isNamedExports(exportClause) || imported.size === 0) return code;
  const elements = exportClause.elements;
  if (elements.length !== imported.size) return code;
  const groups = new Map<string, string[]>();
  const seen = new Set<string>();
  for (const element of elements) {
    if (element.isTypeOnly) return code;
    const local = element.propertyName?.text ?? element.name.text;
    const binding = imported.get(local);
    if (!binding || seen.has(local)) return code;
    seen.add(local);
    const names = groups.get(binding.specifier) ?? [];
    names.push(
      binding.original === element.name.text
        ? binding.original
        : `${binding.original} as ${element.name.text}`,
    );
    groups.set(binding.specifier, names);
  }
  if (seen.size !== imported.size) return code;
  return [...groups]
    .map(([specifier, names]) => `export{${names.join(',')}}from${JSON.stringify(specifier)};`)
    .join('');
}

const SPECIFIER_RE = /(['"])(@pxs-gen\/(?:runtime|render-canvas2d))(['"])/g;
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

for (const file of emittedFiles(DIST_DIR)) {
  if (!file.endsWith('.js')) continue;
  const { code } = transformSync(readFileSync(file, 'utf8'), {
    loader: 'js',
    format: 'esm',
    minify: true,
    legalComments: 'none',
    target: 'es2023',
  });
  writeFileSync(file, compactReexports(code));
}

for (const suffix of ['index.js', 'index.d.ts']) {
  readFileSync(join(DIST_DIR, suffix), 'utf8');
}
for (const name of CORE_SUBPATHS) {
  for (const suffix of ['index.js', 'index.d.ts']) {
    const expected = join(DIST_DIR, name, 'src', suffix);
    readFileSync(expected, 'utf8');
  }
}

if (BUILD_VIEWER_DIST) {
  rmSync(VIEWER_DIST_DIR, { recursive: true, force: true });
  mkdirSync(VIEWER_DIST_DIR, { recursive: true });
  cpSync(VIEWER_ASSETS_DIR, join(VIEWER_DIST_DIR, 'assets'), {
    recursive: true,
    filter: (source) => !source.endsWith('.d.ts'),
  });
  copyFileSync(join(VIEWER_ASSETS_DIR, 'index.html'), join(VIEWER_DIST_DIR, 'index.html'));
  const vendorDir = join(VIEWER_DIST_DIR, 'vendor');
  mkdirSync(vendorDir, { recursive: true });
  copyFileSync(join(DIST_DIR, 'index.js'), join(vendorDir, 'index.js'));
  for (const name of CORE_SUBPATHS) {
    cpSync(join(DIST_DIR, name), join(vendorDir, name), { recursive: true });
  }
}
