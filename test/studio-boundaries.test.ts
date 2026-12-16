import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CORE = ['protocol', 'pixel', 'runtime', 'render-canvas2d'];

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

function imports(file: string): Array<{ specifier: string; line: number }> {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const found: Array<{ specifier: string; line: number }> = [];
  const visit = (node: ts.Node): void => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier && ts.isStringLiteralLike(node.moduleSpecifier)
    ) {
      found.push({ specifier: node.moduleSpecifier.text, line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1 });
    } else if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'require' && node.arguments.length > 0) {
      const first = node.arguments[0];
      if (first && ts.isStringLiteralLike(first)) {
        found.push({ specifier: first.text, line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1 });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

test('four core source trees never import optional tool packages and root subpaths stay frozen', () => {
  const forbidden = ['craft', 'bakery', 'workspace', 'cli', 'mcp', 'voxel', 'voxel-fixture', 'matter', 'render-pixi']
    .map((name) => `@pxs-gen/${name}`);
  for (const name of CORE) {
    const files = sourceFiles(join(REPO_ROOT, 'packages', name, 'src'));
    assert.ok(files.length > 0, `core package ${name} has sources`);
    for (const file of files) {
      for (const entry of imports(file)) {
        assert.equal(forbidden.includes(entry.specifier), false, `${relative(REPO_ROOT, file)}:${entry.line} imports ${entry.specifier}`);
      }
    }
  }
  const root = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as { exports: Record<string, unknown>; dependencies?: Record<string, unknown> };
  assert.deepEqual(Object.keys(root.exports).sort(), CORE.map((name) => `./${name}`).sort());
  assert.deepEqual(root.dependencies ?? {}, {});
  const buildConfig = JSON.parse(readFileSync(join(REPO_ROOT, 'tsconfig.build.json'), 'utf8')) as { include: string[] };
  assert.deepEqual(buildConfig.include, CORE.map((name) => `packages/${name}/src/**/*.ts`));
});
