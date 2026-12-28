/**
 * Stages the publishable companion package (cli)
 * under dist-packages/<id>/ (or PXS_GEN_PACKAGES_DIR) with compiled ESM, .d.ts
 * declarations, rewritten module specifiers, bundled Studio CLI HTML and pipeline assets,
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
const STUDIO_DIST_DIR = join(REPO_ROOT, 'packages', 'studio', 'dist');
const PIPELINE_RIGS_DIR = join(REPO_ROOT, 'packages', 'pipeline', 'rigs');
const PIPELINE_MANNEQUINS_DIR = join(REPO_ROOT, 'packages', 'pipeline', 'mannequins');
const PIPELINE_MODULAR_ASSETS_DIR = join(REPO_ROOT, 'packages', 'pipeline', 'modular-assets');
const VFX_BANK_ASSET_PATH = join(REPO_ROOT, 'packages', 'pipeline', 'vfx', 'vfx-bank.json');
const STUDIO_CLI_HTML_FILES = ['cli-studio.html', 'standalone-template.html'] as const;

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

function assertFreshStudioDist(): void {
  for (const artifact of ['index.js', 'index.d.ts']) {
    const path = join(REPO_ROOT, 'dist', artifact);
    if (!existsSync(path)) {
      throw new Error(`root package artifact is missing at ${path}; run "pnpm run build" first`);
    }
  }
  for (const htmlName of STUDIO_CLI_HTML_FILES) {
    const htmlPath = join(STUDIO_DIST_DIR, htmlName);
    if (!existsSync(htmlPath)) {
      throw new Error(`studio CLI artifact is missing at ${htmlPath}; run "pnpm run build" first`);
    }
    const html = readFileSync(htmlPath, 'utf8');
    if (html.length === 0) {
      throw new Error(`studio CLI artifact is empty at ${htmlPath}; run "pnpm run build" first`);
    }
    if (/https?:\/\//i.test(html)) {
      throw new Error(`studio CLI artifact ${htmlPath} contains an external http(s) URL`);
    }
  }
  if (!existsSync(join(PIPELINE_RIGS_DIR, 'rigs-manifest.json'))) {
    throw new Error(`canonical rigs manifest is missing at ${join(PIPELINE_RIGS_DIR, 'rigs-manifest.json')}`);
  }
  if (!existsSync(VFX_BANK_ASSET_PATH)) {
    throw new Error(`canonical vfx-bank.json is missing at ${VFX_BANK_ASSET_PATH}`);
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
  readonly excludeDirs?: ReadonlySet<string>;
  readonly copyStudioAssets?: boolean;
  readonly copyCliAssets?: boolean;
  readonly readmeBody: (version: string) => string;
}

export function readmeBody(): string {
  return `# @pxs-gen/cli

Command-line PXS-Rig pipeline tools, deterministic rig runtime, Canvas 2D adapter, exporter and Pixel Atelier v2 Studio preview for [pxs-gen](https://github.com/PXS-Lab/pxs-gen).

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
    sourceTrees: ['pipeline', 'studio', 'cli'],
    rootDir: join(REPO_ROOT, 'packages'),
    bundledPackages: new Set(['pipeline', 'studio', 'cli']),
    excludeDirs: new Set([join(REPO_ROOT, 'packages', 'studio', 'src', 'ui')]),
    bin: { 'pxs-gen': './dist/cli/src/bin.js' },
    exportsTarget: './dist/cli/src/index',
    files: ['dist'],
    copyStudioAssets: true,
    copyCliAssets: true,
    readmeBody,
  },
];

function collectTsFiles(dir: string, excludeDirs?: ReadonlySet<string>): string[] {
  const out: string[] = [];
  if (excludeDirs?.has(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectTsFiles(full, excludeDirs));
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
    collectTsFiles(join(REPO_ROOT, 'packages', tree, 'src'), spec.excludeDirs),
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

  if (spec.copyStudioAssets) {
    const studioStageDir = join(distDir, 'studio');
    mkdirSync(studioStageDir, { recursive: true });
    for (const htmlName of STUDIO_CLI_HTML_FILES) {
      copyFileSync(join(STUDIO_DIST_DIR, htmlName), join(studioStageDir, htmlName));
    }
  }

  // CLI-only runtime assets live under dist/ so the root pxs-gen package stays asset-free.
  // Ship a single canonical vfx-bank.json under dist/vfx/vfx-bank.json (I-000146).
  if (spec.copyCliAssets) {
    cpSync(PIPELINE_RIGS_DIR, join(distDir, 'rigs'), { recursive: true });
    mkdirSync(join(distDir, 'vfx'), { recursive: true });
    copyFileSync(VFX_BANK_ASSET_PATH, join(distDir, 'vfx', 'vfx-bank.json'));
    cpSync(PIPELINE_MANNEQUINS_DIR, join(distDir, 'mannequins'), { recursive: true });
    cpSync(PIPELINE_MODULAR_ASSETS_DIR, join(distDir, 'modular-assets'), { recursive: true });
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
  assertFreshStudioDist();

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
