import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CORE = ['protocol', 'pixel', 'runtime', 'render-canvas2d'];
const REMOVED_PACKAGES = ['voxel', 'voxel-fixture', 'render-pixi', 'matter', 'bakery', 'craft'];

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

function imports(file: string): Array<{ specifier: string; line: number }> {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const found: Array<{ specifier: string; line: number }> = [];
  walk(source, (node) => {
    const specifier = importSpecifier(node);
    if (specifier !== null) found.push({ specifier, line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1 });
  });
  return found;
}

test('case 1: root manifest keeps removed packages out of the core graph', () => {
  const manifest = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8'));
  assert.deepEqual(Object.keys(manifest.exports).sort(), CORE.map((name) => `./${name}`).sort());
  assert.deepEqual(manifest.dependencies ?? {}, {});
  for (const dependency of ['three', 'pixi.js', '@types/three']) assert.equal(manifest.devDependencies?.[dependency], undefined);
  assert.deepEqual(manifest.workspaces, ['packages/*']);
  for (const name of CORE) {
    const coreManifest = JSON.parse(readFileSync(join(REPO_ROOT, 'packages', name, 'package.json'), 'utf8')) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    for (const dependency of Object.keys({ ...coreManifest.dependencies, ...coreManifest.devDependencies })) {
      assert.ok(dependency.startsWith('@pxs-gen/'), `${name} depends on third-party ${dependency}`);
    }
    assert.deepEqual(coreManifest.devDependencies ?? {}, {}, `${name} declares zero dev dependencies`);
  }
});

test('case 2: core build includes exactly the four core source trees', () => {
  const config = JSON.parse(readFileSync(join(REPO_ROOT, 'tsconfig.build.json'), 'utf8'));
  assert.deepEqual(config.include, CORE.map((name) => `packages/${name}/src/**/*.ts`));
});

test('case 3: core sources import only core workspace packages and no removed package or renderer', () => {
  const removedSpecifiers: Record<string, true> = Object.fromEntries(
    REMOVED_PACKAGES.map((name) => [`@pxs-gen/${name}`, true as const]),
  );
  let scanned = 0;
  for (const pkg of CORE) {
    const files = sourceFiles(join(REPO_ROOT, 'packages', pkg, 'src'));
    assert.ok(files.length > 0, `${pkg} source scan is non-vacuous`);
    for (const file of files) {
      scanned += 1;
      for (const { specifier, line } of imports(file)) {
        assert.equal(Object.hasOwn(removedSpecifiers, specifier), false, `${relative(REPO_ROOT, file)}:${line} imports ${specifier}`);
        assert.equal(specifier === 'three' || specifier.startsWith('three/'), false, `${relative(REPO_ROOT, file)}:${line} imports ${specifier}`);
        assert.equal(specifier === 'pixi.js' || specifier.startsWith('pixi.js/'), false, `${relative(REPO_ROOT, file)}:${line} imports ${specifier}`);
        if (specifier.startsWith('@pxs-gen/')) {
          assert.ok(CORE.map((name) => `@pxs-gen/${name}`).includes(specifier), `${relative(REPO_ROOT, file)}:${line} imports ${specifier}`);
        }
      }
    }
  }
  assert.ok(scanned >= CORE.length, 'core source files were scanned');
});
