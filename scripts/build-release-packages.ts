/**
 * Stages the publishable companion package (cli)
 * under dist-packages/<id>/ (or PXS_GEN_PACKAGES_DIR) with compiled ESM, .d.ts
 * declarations, rewritten module specifiers, bundled Viewer assets,
 * and lockstep package manifests linked to the root pxs-gen version.
 */

import {
  chmodSync,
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
import { basename, dirname, isAbsolute, join, parse, posix, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

import {
  CORE_SUBPATHS,
  PUBLIC_PACKAGES,
  REPO_BUGS,
  REPO_HOMEPAGE,
  REPO_URL,
  type CompanionPackageId,
} from './release-packages.ts';

const REPO_ROOT = realpathSync(resolve(dirname(fileURLToPath(import.meta.url)), '..'));
const BASE_TSCONFIG_PATH = join(REPO_ROOT, 'tsconfig.base.json');
const VIEWER_ASSETS_DIR = join(REPO_ROOT, 'packages', 'viewer', 'assets');
const VIEWER_DIST_DIR = join(REPO_ROOT, 'packages', 'viewer', 'dist');
const PIPELINE_MANNEQUINS_DIR = join(REPO_ROOT, 'packages', 'pipeline', 'mannequins');
const VFX_BANK_ASSET_PATH = join(REPO_ROOT, 'packages', 'pipeline', 'vfx', 'vfx-bank.json');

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

const OUT_DIR_OVERRIDE = process.env.PXS_GEN_PACKAGES_DIR;
const requestedOutRoot = OUT_DIR_OVERRIDE ? resolve(OUT_DIR_OVERRIDE) : join(REPO_ROOT, 'dist-packages');
if (isSymlink(requestedOutRoot)) {
  throw new Error(`unsafe PXS_GEN_PACKAGES_DIR "${requestedOutRoot}": output directory must not be a symlink`);
}
const OUT_ROOT = canonicalPath(requestedOutRoot);
if (OUT_DIR_OVERRIDE && OUT_ROOT !== requestedOutRoot) {
  throw new Error(`unsafe PXS_GEN_PACKAGES_DIR "${requestedOutRoot}": path must not traverse a symlink`);
}
const repoRelative = relative(OUT_ROOT, REPO_ROOT);
const containsRepo =
  repoRelative === '' ||
  (repoRelative !== '..' && !repoRelative.startsWith(`..${sep}`) && !isAbsolute(repoRelative));
if (
  OUT_ROOT === parse(OUT_ROOT).root ||
  containsRepo ||
  basename(OUT_ROOT) !== 'dist-packages'
) {
  throw new Error(
    `unsafe PXS_GEN_PACKAGES_DIR "${requestedOutRoot}": choose a directory named "dist-packages" that is not the filesystem root, repository root, or an ancestor of the repository`,
  );
}

function relativeFiles(root: string): string[] {
  const out: string[] = [];
  const walk = (dir: string, prefix: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(join(dir, entry.name), rel);
      else out.push(rel);
    }
  };
  walk(root, '');
  return out.sort();
}

function assertFreshViewerDist(): void {
  for (const artifact of ['index.js', 'index.d.ts']) {
    const path = join(REPO_ROOT, 'dist', artifact);
    if (!existsSync(path)) {
      throw new Error(`root package artifact is missing at ${path}; run "pnpm run build" first`);
    }
  }
  if (!existsSync(VIEWER_DIST_DIR)) {
    throw new Error(`viewer static distribution is missing at ${VIEWER_DIST_DIR}; run "pnpm run build" first`);
  }
  const compareTree = (
    label: string,
    actualRoot: string,
    expectedRoot: string,
    filterExpected: (rel: string) => boolean = () => true,
  ): void => {
    for (const root of [actualRoot, expectedRoot]) {
      if (!existsSync(root)) {
        throw new Error(`${label}: missing directory ${root}; run "pnpm run build" first`);
      }
    }
    const actualFiles = relativeFiles(actualRoot);
    const expectedFiles = relativeFiles(expectedRoot).filter(filterExpected);
    if (JSON.stringify(actualFiles) !== JSON.stringify(expectedFiles)) {
      throw new Error(`${label} file set differs; run "pnpm run build" first`);
    }
    for (const rel of expectedFiles) {
      if (!readFileSync(join(actualRoot, rel)).equals(readFileSync(join(expectedRoot, rel)))) {
        throw new Error(`${label} bytes differ for ${rel}; run "pnpm run build" first`);
      }
    }
  };
  compareTree(
    'Viewer dist assets vs source',
    join(VIEWER_DIST_DIR, 'assets'),
    VIEWER_ASSETS_DIR,
    (rel) => !rel.endsWith('.d.ts'),
  );
  const actualIndex = join(VIEWER_DIST_DIR, 'index.html');
  const sourceIndex = join(VIEWER_ASSETS_DIR, 'index.html');
  if (!existsSync(actualIndex) || !readFileSync(actualIndex).equals(readFileSync(sourceIndex))) {
    throw new Error('Viewer dist index.html bytes differ from source; run "pnpm run build" first');
  }
  const viewerVendorDir = join(VIEWER_DIST_DIR, 'vendor');
  if (!existsSync(viewerVendorDir)) {
    throw new Error(`missing Viewer dist vendor at ${viewerVendorDir}; run "pnpm run build" first`);
  }
  const vendorEntries = readdirSync(viewerVendorDir, { withFileTypes: true });
  const vendorRoots = vendorEntries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  const vendorFiles = vendorEntries
    .filter((entry) => !entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  if (
    JSON.stringify(vendorRoots) !== JSON.stringify([...CORE_SUBPATHS].sort()) ||
    JSON.stringify(vendorFiles) !== JSON.stringify(['index.js'])
  ) {
    throw new Error(
      `Viewer dist vendor layout ${JSON.stringify([...vendorFiles, ...vendorRoots])} != root index + two core subpaths; run "pnpm run build" first`,
    );
  }
  if (!readFileSync(join(viewerVendorDir, 'index.js')).equals(readFileSync(join(REPO_ROOT, 'dist', 'index.js')))) {
    throw new Error('Viewer dist vendor/index.js differs from root dist/index.js; run "pnpm run build" first');
  }
  for (const name of CORE_SUBPATHS) {
    compareTree(
      `Viewer dist vendor/${name} vs core dist`,
      join(viewerVendorDir, name),
      join(REPO_ROOT, 'dist', name),
    );
  }
}

interface RootManifest {
  version: string;
  license?: string;
  engines?: Record<string, string>;
}

interface CompanionManifest {
  description?: string;
  keywords?: string[];
}

function loadCompanionManifest(id: CompanionPackageId): Required<CompanionManifest> {
  const manifestPath = join(REPO_ROOT, 'packages', id, 'package.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as CompanionManifest;
  if (typeof manifest.description !== 'string' || manifest.description.length === 0) {
    throw new Error(`${manifestPath} must declare a non-empty description`);
  }
  if (
    !Array.isArray(manifest.keywords) ||
    manifest.keywords.length === 0 ||
    manifest.keywords.some((keyword) => typeof keyword !== 'string' || keyword.length === 0)
  ) {
    throw new Error(`${manifestPath} must declare non-empty string keywords`);
  }
  return { description: manifest.description, keywords: manifest.keywords };
}

interface CompanionBuildSpec {
  readonly id: CompanionPackageId;
  readonly sourceTrees: readonly string[];
  readonly rootDir: string;
  readonly bundledPackages: ReadonlySet<string>;
  readonly bin?: Readonly<Record<string, string>>;
  readonly exportsTarget: string;
  readonly files: readonly string[];
  readonly peerDependencies?: Readonly<Record<string, string>>;
  readonly peerDependenciesMeta?: Readonly<Record<string, { readonly optional?: boolean }>>;
  readonly copyViewerAssets?: boolean;
  readonly copyCliAssets?: boolean;
  readonly readmeBody: (version: string) => string;
}

export function readmeBody(): string {
  return `# @pxs-gen/cli

Command-line PXS-Rig workspace tools, deterministic rig runtime, Canvas 2D adapter, exporter and static Viewer for [pxs-gen](https://github.com/PXS-Lab/pxs-gen).

## Commands

\`\`\`bash
# Run directly with npx
npx -y @pxs-gen/cli preview --port 4173
npx -y @pxs-gen/cli preview --dir ./rigs --port 4173
npx -y @pxs-gen/cli preview --bundle ./rig.pxsrig --out-html ./preview.html
npx -y @pxs-gen/cli ref --list-profiles
npx -y @pxs-gen/cli ref --action card.json --out ./out/action
npx -y @pxs-gen/cli extract --input sheet.png --profile studio_64 --layout 2x4 --out ./out/extract
npx -y @pxs-gen/cli rig compile --config rig.config.json --out ./rig.json
npx -y @pxs-gen/cli rig stats ./rig.json
npx -y @pxs-gen/cli rig transcode ./rig.json --codec rle-b64/1 --out ./rig-rle.json
npx -y @pxs-gen/cli rig pack --id hero --profile side_chibi_64 --action idle=./idle --out ./hero.rig.json
npx -y @pxs-gen/cli rig pack --base ./hero.rig.json --action cast=./cast --out ./hero-next.rig.json
npx -y @pxs-gen/cli rig inspect ./hero.rig.json
npx -y @pxs-gen/cli rig starter --list
npx -y @pxs-gen/cli rig starter --id side_chibi_64_mvp --out ./starter --with-vfx
npx -y @pxs-gen/cli rig vfx-bank --out ./vfx-bank.json
npx -y @pxs-gen/cli export ./hero.rig.json --out ./out/export

# Or install globally
npm install -g @pxs-gen/cli
pxs-gen preview --port 4173
\`\`\`

See the [pxs-gen documentation](https://github.com/PXS-Lab/pxs-gen#readme) for full command reference and workflows.
`;
}

const COMPANION_SPECS: readonly CompanionBuildSpec[] = [
  {
    id: 'cli',
    sourceTrees: ['pipeline', 'viewer', 'cli'],
    rootDir: join(REPO_ROOT, 'packages'),
    bundledPackages: new Set(['pipeline', 'viewer', 'cli']),
    bin: { 'pxs-gen': './dist/cli/src/bin.js' },
    exportsTarget: './dist/cli/src/index',
    files: ['dist'],
    copyViewerAssets: true,
    copyCliAssets: true,
    readmeBody,
  },
];

function collectTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectTsFiles(full));
    else if (entry.isFile() && entry.name.endsWith('.ts')) out.push(full);
  }
  return out.sort();
}

function collectEmittedFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectEmittedFiles(full));
    else if (entry.name.endsWith('.js') || entry.name.endsWith('.d.ts')) out.push(full);
  }
  return out.sort();
}

function toRelativeJsImport(fromFile: string, toTargetFile: string): string {
  const fromDirPosix = dirname(fromFile).split(sep).join('/');
  const targetPosix = toTargetFile.split(sep).join('/');
  const rel = posix.relative(fromDirPosix, targetPosix);
  return rel.startsWith('.') ? rel : `./${rel}`;
}

interface SpecifierNode {
  readonly start: number;
  readonly end: number;
  readonly text: string;
}

function collectModuleSpecifierNodes(source: ts.SourceFile): SpecifierNode[] {
  const nodes: SpecifierNode[] = [];
  const pushLiteral = (lit: ts.StringLiteralLike): void => {
    nodes.push({
      start: lit.getStart(source) + 1,
      end: lit.getEnd() - 1,
      text: lit.text,
    });
  };
  const visit = (node: ts.Node): void => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteralLike(node.moduleSpecifier)
    ) {
      pushLiteral(node.moduleSpecifier);
    } else if (ts.isCallExpression(node) && node.arguments.length > 0) {
      const first = node.arguments[0];
      if (
        ts.isStringLiteralLike(first) &&
        (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
          (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
      ) {
        pushLiteral(first);
      }
    } else if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument) &&
      ts.isStringLiteralLike(node.argument.literal)
    ) {
      pushLiteral(node.argument.literal);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return nodes;
}

function rewriteEmittedSpecifiers(
  file: string,
  distDir: string,
  rewritableNames: ReadonlySet<string>,
): void {
  const before = readFileSync(file, 'utf8');
  const source = ts.createSourceFile(file, before, ts.ScriptTarget.Latest, true);
  const edits: Array<{ start: number; end: number; replacement: string }> = [];

  for (const spec of collectModuleSpecifierNodes(source)) {
    const workspaceMatch = /^@pxs-gen\/([a-z0-9-]+)$/.exec(spec.text);
    if (workspaceMatch && rewritableNames.has(workspaceMatch[1])) {
      const pkgName = workspaceMatch[1];
      const replacement = CORE_SUBPATHS.some((subpath) => subpath === pkgName)
        ? `pxs-gen/${pkgName}`
        : toRelativeJsImport(file, join(distDir, pkgName, 'src', 'index.js'));
      edits.push({ start: spec.start, end: spec.end, replacement });
      continue;
    }
    if (/^\.[^'"\n]*?\.ts$/.test(spec.text)) {
      edits.push({
        start: spec.start,
        end: spec.end,
        replacement: `${spec.text.slice(0, -3)}.js`,
      });
    }
  }

  if (edits.length > 0) {
    edits.sort((a, b) => b.start - a.start);
    let after = before;
    for (const edit of edits) {
      after = `${after.slice(0, edit.start)}${edit.replacement}${after.slice(edit.end)}`;
    }
    writeFileSync(file, after);
  }

  const verifiedSource = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  for (const spec of collectModuleSpecifierNodes(verifiedSource)) {
    if (spec.text.startsWith('@pxs-gen/')) {
      throw new Error(`${file} retains an @pxs-gen/ module specifier "${spec.text}"`);
    }
    if (/^\.[^'"\n]*\.ts$/.test(spec.text)) {
      throw new Error(`${file} retains a relative .ts module specifier "${spec.text}"`);
    }
  }
}

function loadCompilerOptions(rootDir: string, outDir: string): ts.CompilerOptions {
  const parsed = ts.readConfigFile(BASE_TSCONFIG_PATH, ts.sys.readFile);
  if (parsed.error) {
    throw new Error(ts.flattenDiagnosticMessageText(parsed.error.messageText, '\n'));
  }
  const converted = ts.parseJsonConfigFileContent(parsed.config, ts.sys, REPO_ROOT);
  if (converted.errors.length > 0) {
    throw new Error(converted.errors.map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n')).join('\n'));
  }
  return {
    ...converted.options,
    noEmit: false,
    declaration: true,
    rootDir,
    outDir,
    rewriteRelativeImportExtensions: true,
  };
}

function buildCompanionPackage(spec: CompanionBuildSpec, rootManifest: RootManifest): void {
  const meta = PUBLIC_PACKAGES.find((entry) => entry.id === spec.id);
  if (!meta) throw new Error(`missing PUBLIC_PACKAGES metadata for "${spec.id}"`);
  const companionManifest = loadCompanionManifest(spec.id);

  const stageDir = join(OUT_ROOT, spec.id);
  const distDir = join(stageDir, 'dist');
  mkdirSync(distDir, { recursive: true });

  const inputFiles = spec.sourceTrees.flatMap((tree) =>
    collectTsFiles(join(REPO_ROOT, 'packages', tree, 'src')),
  );
  const compilerOptions = loadCompilerOptions(spec.rootDir, distDir);
  const program = ts.createProgram(inputFiles, compilerOptions);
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
    throw new Error(
      `${meta.name} build failed:\n${formatted.join('')}${emitResult.emitSkipped ? 'emit skipped' : ''}`,
    );
  }

  const rewritableNames = new Set([...CORE_SUBPATHS, ...spec.bundledPackages]);

  for (const file of collectEmittedFiles(distDir)) {
    rewriteEmittedSpecifiers(file, distDir, rewritableNames);
  }

  if (spec.bin) {
    for (const binRel of Object.values(spec.bin)) {
      chmodSync(join(stageDir, binRel), 0o755);
    }
  }

  if (spec.copyViewerAssets) {
    cpSync(VIEWER_DIST_DIR, join(distDir, 'viewer'), { recursive: true });
  }

  // CLI-only runtime assets live under dist/ so the root pxs-gen package stays asset-free.
  if (spec.copyCliAssets) {
    cpSync(PIPELINE_MANNEQUINS_DIR, join(distDir, 'mannequins'), { recursive: true });
    copyFileSync(VFX_BANK_ASSET_PATH, join(distDir, 'vfx-bank.json'));
  }

  const manifest: Record<string, unknown> = {
    name: meta.name,
    version: rootManifest.version,
    type: 'module',
    description: companionManifest.description,
    license: rootManifest.license ?? 'MIT',
    homepage: REPO_HOMEPAGE,
    bugs: { url: REPO_BUGS },
    repository: {
      type: 'git',
      url: REPO_URL,
      ...(meta.repositoryDirectory ? { directory: meta.repositoryDirectory } : {}),
    },
    keywords: companionManifest.keywords,
    engines: rootManifest.engines ?? { node: '>=22.18.0' },
    publishConfig: { access: 'public' },
    files: [...spec.files],
    ...(spec.bin ? { bin: spec.bin } : {}),
    exports: {
      '.': {
        types: `${spec.exportsTarget}.d.ts`,
        import: `${spec.exportsTarget}.js`,
      },
    },
    dependencies: {
      'pxs-gen': rootManifest.version,
    },
    ...(spec.peerDependencies ? { peerDependencies: spec.peerDependencies } : {}),
    ...(spec.peerDependenciesMeta ? { peerDependenciesMeta: spec.peerDependenciesMeta } : {}),
  };

  writeFileSync(join(stageDir, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(join(stageDir, 'README.md'), spec.readmeBody(rootManifest.version));
  copyFileSync(join(REPO_ROOT, 'LICENSE'), join(stageDir, 'LICENSE'));
}

function isEntrypoint(): boolean {
  const entry = process.argv[1];
  if (entry === undefined) return false;
  try {
    return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isEntrypoint()) {
  assertFreshViewerDist();

  const rootManifest = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as RootManifest;
  if (!rootManifest.version || rootManifest.version === '0.0.0') {
    throw new Error(`root package.json version must be set to a release version, got "${rootManifest.version}"`);
  }

  rmSync(OUT_ROOT, { recursive: true, force: true });
  mkdirSync(OUT_ROOT, { recursive: true });

  for (const spec of COMPANION_SPECS) {
    buildCompanionPackage(spec, rootManifest);
  }
}
