import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CORE = ['protocol', 'pixel', 'runtime', 'render-canvas2d'];
const OPTIONAL = ['voxel', 'render-pixi', 'matter'] as const;
const WHITELISTS: Record<(typeof OPTIONAL)[number], readonly string[]> = {
  voxel: ['@pxs-gen/protocol', '@pxs-gen/runtime', 'three'],
  'render-pixi': ['@pxs-gen/pixel', '@pxs-gen/runtime', '@pxs-gen/render-canvas2d', 'pixi.js'],
  matter: ['@pxs-gen/protocol', '@pxs-gen/runtime'],
};
const OPTIONAL_IMPORTS = new Set(OPTIONAL.map((name) => `@pxs-gen/${name}`));

function sourceFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(full));
    else if (entry.name.endsWith('.ts')) out.push(full);
  }
  return out.sort();
}

function importSpecifier(node: ts.Node): string | null {
  if (
    (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
    node.moduleSpecifier && ts.isStringLiteralLike(node.moduleSpecifier)
  ) return node.moduleSpecifier.text;
  if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'require' && node.arguments.length > 0) {
    const first = node.arguments[0];
    if (ts.isStringLiteralLike(first)) return first.text;
  }
  if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference) && ts.isStringLiteralLike(node.moduleReference.expression)) {
    return node.moduleReference.expression.text;
  }
  return null;
}

function walk(node: ts.Node, visit: (node: ts.Node) => void): void {
  visit(node);
  ts.forEachChild(node, (child) => walk(child, visit));
}

function parse(file: string): ts.SourceFile {
  return ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
}

function staticPixiImportReason(node: ts.Node): string | null {
  if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
    const specifier = node.moduleSpecifier;
    if (specifier && ts.isStringLiteralLike(specifier) && specifier.text === 'pixi.js') return 'static import';
  }
  if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
    const specifier = node.moduleReference.expression;
    if (ts.isStringLiteralLike(specifier) && specifier.text === 'pixi.js') return 'import-equals';
  }
  if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'require' && node.arguments.length > 0) {
    const specifier = node.arguments[0];
    if (ts.isStringLiteralLike(specifier) && specifier.text === 'pixi.js') return 'require';
  }
  return null;
}

function imports(file: string): Array<{ specifier: string; line: number }> {
  const source = parse(file);
  const found: Array<{ specifier: string; line: number }> = [];
  walk(source, (node) => {
    const specifier = importSpecifier(node);
    if (specifier !== null) found.push({ specifier, line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1 });
  });
  return found;
}

function forbiddenImportReason(pkg: (typeof OPTIONAL)[number], specifier: string): string | null {
  const forbidden = new Set(OPTIONAL_IMPORTS);
  forbidden.delete(`@pxs-gen/${pkg}`);
  if (forbidden.has(specifier)) return `${pkg} imports optional package ${specifier}`;
  if (pkg !== 'voxel' && (specifier === 'three' || specifier.startsWith('three/'))) return `${pkg} imports ${specifier}`;
  if (pkg !== 'render-pixi' && (specifier === 'pixi.js' || specifier.startsWith('pixi.js/'))) return `${pkg} imports ${specifier}`;
  if (pkg === 'matter' && ['@pxs-gen/pixel', '@pxs-gen/render-canvas2d'].includes(specifier)) return `matter imports ${specifier}`;
  return null;
}

test('case 1: root manifest keeps optional packages out of the core graph', () => {
  const manifest = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8'));
  assert.deepEqual(Object.keys(manifest.exports).sort(), CORE.map((name) => `./${name}`).sort());
  assert.deepEqual(manifest.dependencies ?? {}, {});
  for (const dependency of ['three', 'pixi.js', '@types/three']) assert.equal(manifest.devDependencies?.[dependency], undefined);
  assert.deepEqual(manifest.workspaces, ['packages/*']);
});

test('case 2: core build includes exactly the four core source trees', () => {
  const config = JSON.parse(readFileSync(join(REPO_ROOT, 'tsconfig.build.json'), 'utf8'));
  assert.deepEqual(config.include, CORE.map((name) => `packages/${name}/src/**/*.ts`));
});

test('case 3: optional manifests use private workspace metadata and dependency whitelists', () => {
  for (const pkg of OPTIONAL) {
    const dir = join(REPO_ROOT, 'packages', pkg);
    if (!existsSync(dir)) {
      assert.equal(pkg === 'render-pixi', false, 'render-pixi is required');
      continue;
    }
    const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    assert.equal(manifest.private, true);
    assert.equal(manifest.version, '0.0.0');
    assert.equal(manifest.type, 'module');
    assert.deepEqual(manifest.exports, { '.': './src/index.ts' });
    for (const dependency of Object.keys(manifest.dependencies ?? {})) assert.ok(WHITELISTS[pkg].includes(dependency), `${pkg} dependency ${dependency}`);
    if (pkg === 'voxel') {
      for (const dependency of Object.keys(manifest.devDependencies ?? {})) assert.ok(['@types/three', '@pxs-gen/voxel-fixture'].includes(dependency), `${pkg} devDependency ${dependency}`);
    } else {
      assert.deepEqual(manifest.devDependencies ?? {}, {});
    }
  }
});

test('case 4: parsed cross-package imports obey optional isolation and reject forbidden content', () => {
  const inMemorySpecifiers = new Map<string, string[]>();
  for (const pkg of OPTIONAL) {
    inMemorySpecifiers.set(pkg, [
      ...OPTIONAL.filter((other) => other !== pkg).map((other) => `@pxs-gen/${other}`),
      ...(pkg === 'voxel' ? [] : ['three', 'three/addons/controls/OrbitControls.js']),
      ...(pkg === 'render-pixi' ? [] : ['pixi.js', 'pixi.js/advanced-renderer']),
      ...(pkg === 'matter' ? ['@pxs-gen/pixel', '@pxs-gen/render-canvas2d'] : []),
    ]);
  }
  for (const pkg of OPTIONAL) {
    for (const specifier of inMemorySpecifiers.get(pkg) ?? []) assert.ok(forbiddenImportReason(pkg, specifier), `${pkg} must reject ${specifier}`);
  }
  const matterFiles = sourceFiles(join(REPO_ROOT, 'packages', 'matter', 'src'));
  assert.ok(matterFiles.length > 0, 'matter cross-import scan is non-vacuous');
  for (const pkg of OPTIONAL) {
    const dir = join(REPO_ROOT, 'packages', pkg, 'src');
  if (!existsSync(dir)) continue;
  const files = sourceFiles(dir);
    if (files.length === 0 && pkg !== 'render-pixi') continue;
    assert.ok(files.length > 0, `${pkg} scan is non-vacuous`);
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      assert.doesNotMatch(text, /PixelAlchemist|chemistry/i, relative(REPO_ROOT, file));
      for (const { specifier, line } of imports(file)) {
        assert.equal(forbiddenImportReason(pkg, specifier), null, `${relative(REPO_ROOT, file)}:${line} imports ${specifier}`);
      }
    }
  }
});

test('case 5: matter is core-only and Pixi is loaded only lazily from pixi-surface.ts', () => {
  const staticForms = [
    "import 'pixi.js';",
    "export * from 'pixi.js';",
    "import pixi = require('pixi.js');",
    "require('pixi.js');",
    "await import('pixi.js');",
  ];
  for (const text of staticForms) {
    const source = ts.createSourceFile('static-form.ts', text, ts.ScriptTarget.Latest, true);
    const reasons: string[] = [];
    walk(source, (node) => {
      const reason = staticPixiImportReason(node);
      if (reason !== null) reasons.push(reason);
    });
    assert.deepEqual(reasons, text.startsWith('await') ? [] : [text.startsWith('export') ? 'static import' : text.startsWith('import pixi') ? 'import-equals' : text.startsWith('require') ? 'require' : 'static import']);
  }
  for (const pkg of ['matter', 'render-pixi'] as const) {
    const dir = join(REPO_ROOT, 'packages', pkg, 'src');
  if (!existsSync(dir)) continue;
  const files = sourceFiles(dir);
    if (files.length === 0 && pkg !== 'render-pixi') continue;
    assert.ok(files.length > 0, `${pkg} scan is non-vacuous`);
    for (const file of files) {
      const source = parse(file);
      walk(source, (node) => {
        if (pkg === 'render-pixi') assert.equal(staticPixiImportReason(node), null, `${relative(REPO_ROOT, file)} statically imports pixi.js`);
        if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments.length > 0 && ts.isStringLiteralLike(node.arguments[0]) && node.arguments[0].text === 'pixi.js') {
          assert.equal(relative(REPO_ROOT, file), 'packages/render-pixi/src/pixi-surface.ts');
        }
        if (pkg !== 'matter') return;
        const specifier = importSpecifier(node);
        if (specifier !== null) assert.ok(specifier === '@pxs-gen/protocol' || specifier === '@pxs-gen/runtime' || specifier.startsWith('.'), `${relative(REPO_ROOT, file)} imports ${specifier}`);
      });
    }
  }
});
