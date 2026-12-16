/**
 * Stages publishable companion packages (cli, mcp, voxel, render-pixi, matter)
 * under dist-packages/<id>/ (or PXS_GEN_PACKAGES_DIR) with compiled ESM, .d.ts
 * declarations, rewritten module specifiers, bundled internal assets/templates,
 * and lockstep package manifests linked to the root pxs-gen version.
 */

import {
  chmodSync,
  copyFileSync,
  cpSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, isAbsolute, join, parse, posix, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

import {
  PUBLIC_PACKAGES,
  REPO_BUGS,
  REPO_HOMEPAGE,
  REPO_URL,
  type CompanionPackageId,
} from './release-packages.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BASE_TSCONFIG_PATH = join(REPO_ROOT, 'tsconfig.base.json');
const CORE_SUBPATHS = new Set(['protocol', 'pixel', 'runtime', 'render-canvas2d']);

const OUT_DIR_OVERRIDE = process.env.PXS_GEN_PACKAGES_DIR;
const OUT_ROOT = OUT_DIR_OVERRIDE ? resolve(OUT_DIR_OVERRIDE) : join(REPO_ROOT, 'dist-packages');

if (OUT_DIR_OVERRIDE) {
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
      `unsafe PXS_GEN_PACKAGES_DIR "${OUT_ROOT}": choose a directory named "dist-packages" that is not the filesystem root, repository root, or an ancestor of the repository`,
    );
  }
}

interface RootManifest {
  version: string;
  license?: string;
  engines?: Record<string, string>;
  keywords?: string[];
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
  readonly copyTemplates?: boolean;
  readonly readmeBody: (version: string) => string;
}

const COMPANION_SPECS: readonly CompanionBuildSpec[] = [
  {
    id: 'cli',
    sourceTrees: ['craft', 'bakery', 'workspace', 'viewer', 'cli'],
    rootDir: join(REPO_ROOT, 'packages'),
    bundledPackages: new Set(['craft', 'bakery', 'workspace', 'viewer', 'cli']),
    bin: { 'pxs-gen': './dist/cli/src/bin.js' },
    exportsTarget: './dist/cli/src/index',
    files: ['dist', 'templates'],
    copyViewerAssets: true,
    copyTemplates: true,
    readmeBody: () => `# @pxs-gen/cli

Command-line studio, craft auditor, live browser previewer, and bundle builder for [pxs-gen](https://github.com/PXS-Lab/pxs-gen).

## Quick Start

\`\`\`bash
# Run directly with npx
npx -y @pxs-gen/cli init ./my-hero --template pro-vanguard-128

# Or install globally
npm install -g @pxs-gen/cli
pxs-gen validate ./my-hero --strict --craft
pxs-gen simulate ./my-hero --ticks 120 --seed 42 --strict
pxs-gen preview ./my-hero
pxs-gen build ./my-hero --out ./dist/my-hero
\`\`\`

See the [pxs-gen documentation](https://github.com/PXS-Lab/pxs-gen#readme) for full command reference and workflows.
`,
  },
  {
    id: 'mcp',
    sourceTrees: ['craft', 'bakery', 'workspace', 'mcp'],
    rootDir: join(REPO_ROOT, 'packages'),
    bundledPackages: new Set(['craft', 'bakery', 'workspace', 'mcp']),
    bin: { 'pxs-gen-mcp': './dist/mcp/src/bin.js' },
    exportsTarget: './dist/mcp/src/index',
    files: ['dist'],
    readmeBody: () => `# @pxs-gen/mcp

Model Context Protocol (MCP) stdio server exposing 18 character authoring, validation, simulation, preview rendering, and build tools for [pxs-gen](https://github.com/PXS-Lab/pxs-gen).

## Configure in an MCP Client

\`\`\`json
{
  "mcpServers": {
    "pxs-gen": {
      "command": "npx",
      "args": ["-y", "@pxs-gen/mcp"]
    }
  }
}
\`\`\`

Or install globally and run \`pxs-gen-mcp\`. See the [pxs-gen documentation](https://github.com/PXS-Lab/pxs-gen#readme) for the complete tool reference.
`,
  },
  {
    id: 'voxel',
    sourceTrees: ['voxel'],
    rootDir: join(REPO_ROOT, 'packages', 'voxel', 'src'),
    bundledPackages: new Set(),
    exportsTarget: './dist/index',
    files: ['dist'],
    peerDependencies: { three: '>=0.170.0' },
    readmeBody: () => `# @pxs-gen/voxel

MagicaVoxel \`.vox\` parser, character voxel importer, and Three.js scene adapter for [pxs-gen](https://github.com/PXS-Lab/pxs-gen).

## Install

\`\`\`bash
npm install pxs-gen @pxs-gen/voxel three
\`\`\`

## Usage

\`\`\`ts
import { importVoxAsPart, createVoxelScene } from '@pxs-gen/voxel';
\`\`\`

See the [pxs-gen documentation](https://github.com/PXS-Lab/pxs-gen#readme) for full API details.
`,
  },
  {
    id: 'render-pixi',
    sourceTrees: ['render-pixi'],
    rootDir: join(REPO_ROOT, 'packages', 'render-pixi', 'src'),
    bundledPackages: new Set(),
    exportsTarget: './dist/index',
    files: ['dist'],
    peerDependencies: { 'pixi.js': '^8.0.0' },
    peerDependenciesMeta: { 'pixi.js': { optional: true } },
    readmeBody: () => `# @pxs-gen/render-pixi

PixiJS v8 character renderer adapter for [pxs-gen](https://github.com/PXS-Lab/pxs-gen).

## Install

\`\`\`bash
npm install pxs-gen @pxs-gen/render-pixi pixi.js
\`\`\`

## Usage

\`\`\`ts
import { createPixiCanvasSurface, mountPixiCharacter } from '@pxs-gen/render-pixi';
\`\`\`

See the [pxs-gen documentation](https://github.com/PXS-Lab/pxs-gen#readme) for full API details.
`,
  },
  {
    id: 'matter',
    sourceTrees: ['matter'],
    rootDir: join(REPO_ROOT, 'packages', 'matter', 'src'),
    bundledPackages: new Set(),
    exportsTarget: './dist/index',
    files: ['dist'],
    readmeBody: () => `# @pxs-gen/matter

Optional \`pxs.matter\` extension validator and deterministic runtime plugin for [pxs-gen](https://github.com/PXS-Lab/pxs-gen).

## Install

\`\`\`bash
npm install pxs-gen @pxs-gen/matter
\`\`\`

## Usage

\`\`\`ts
import { registerMatterExtension, registerMatterPlugin } from '@pxs-gen/matter';
\`\`\`

See the [pxs-gen documentation](https://github.com/PXS-Lab/pxs-gen#readme) for full API details.
`,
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
      const replacement = CORE_SUBPATHS.has(pkgName)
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
    cpSync(
      join(REPO_ROOT, 'packages', 'viewer', 'assets'),
      join(distDir, 'viewer', 'assets'),
      { recursive: true },
    );
  }

  if (spec.copyTemplates) {
    const templatesDir = join(stageDir, 'templates');
    mkdirSync(templatesDir, { recursive: true });
    cpSync(
      join(REPO_ROOT, 'fixtures', 'starter-humanoid'),
      join(templatesDir, 'starter-humanoid'),
      { recursive: true },
    );
    for (const tier of [48, 72, 128, 256]) {
      const id = `pro-vanguard-${tier}`;
      cpSync(join(REPO_ROOT, 'fixtures', 'templates', id), join(templatesDir, id), {
        recursive: true,
      });
    }
  }

  const manifest: Record<string, unknown> = {
    name: meta.name,
    version: rootManifest.version,
    type: 'module',
    description: meta.description,
    license: rootManifest.license ?? 'MIT',
    homepage: REPO_HOMEPAGE,
    bugs: { url: REPO_BUGS },
    repository: {
      type: 'git',
      url: REPO_URL,
      ...(meta.repositoryDirectory ? { directory: meta.repositoryDirectory } : {}),
    },
    keywords: rootManifest.keywords ?? ['pxs-gen'],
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

const rootManifest = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as RootManifest;
if (!rootManifest.version || rootManifest.version === '0.0.0') {
  throw new Error(`root package.json version must be set to a release version, got "${rootManifest.version}"`);
}

rmSync(OUT_ROOT, { recursive: true, force: true });
mkdirSync(OUT_ROOT, { recursive: true });

for (const spec of COMPANION_SPECS) {
  buildCompanionPackage(spec, rootManifest);
}
