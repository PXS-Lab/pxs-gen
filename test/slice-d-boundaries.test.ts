import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CORE = ['protocol', 'pixel', 'runtime', 'render-canvas2d'];
const TOOL_PACKAGES = ['cli', 'mcp', 'workspace', 'viewer'];

function sourceFiles(dir: string): string[] {
  if (!readdirSync(join(REPO_ROOT, 'packages'), { withFileTypes: true }).some((entry) => entry.name === basename(dir))) return [];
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
    node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)
  ) return node.moduleSpecifier.text;
  if (ts.isCallExpression(node) && node.arguments.length > 0) {
    const first = node.arguments[0];
    if (!ts.isStringLiteralLike(first)) return null;
    if (node.expression.kind === ts.SyntaxKind.ImportKeyword) return first.text;
    if (ts.isIdentifier(node.expression) && node.expression.text === 'require') return first.text;
  }
  if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference) &&
    ts.isStringLiteral(node.moduleReference.expression)) return node.moduleReference.expression.text;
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
    if (specifier !== null) {
      const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
      found.push({ specifier, line: line + 1 });
    }
  });
  return found;
}

test('core source trees never import tool packages and runtime imports only protocol', () => {
  const forbiddenTools = TOOL_PACKAGES.map((name) => `@pxs-gen/${name}`);
  for (const name of CORE) {
    for (const file of sourceFiles(join(REPO_ROOT, 'packages', name, 'src'))) {
      for (const entry of imports(file)) {
        assert.equal(forbiddenTools.includes(entry.specifier), false, `${file}:${entry.line} imports ${entry.specifier}`);
        if (name === 'runtime' && entry.specifier.startsWith('@pxs-gen/')) {
          assert.equal(entry.specifier, '@pxs-gen/protocol', `${file}:${entry.line} imports ${entry.specifier}`);
        }
      }
    }
  }
});

test('tool packages contain no browser framework, renderer or legacy editor identifiers', () => {
  const forbidden = /vue|pixi|three|PixelAlchemist|@pixel-engine/i;
  for (const name of TOOL_PACKAGES) {
    const dir = join(REPO_ROOT, 'packages', name);
    for (const file of sourceFiles(dir)) {
      const source = readFileSync(file, 'utf8');
      const match = forbidden.exec(source);
      assert.equal(match, null, `${file} contains ${match?.[0] ?? 'a forbidden identifier'}`);
    }
  }
});

test('core build includes only the four core source trees', () => {
  const config = JSON.parse(readFileSync(join(REPO_ROOT, 'tsconfig.build.json'), 'utf8')) as { include: string[] };
  assert.deepEqual(config.include, CORE.map((name) => `packages/${name}/src/**/*.ts`));
  const root = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as { exports: Record<string, unknown> };
  assert.deepEqual(Object.keys(root.exports).sort(), CORE.map((name) => `./${name}`).sort());
});

test('tool package manifests depend only on @pxs-gen packages', () => {
  for (const name of TOOL_PACKAGES) {
    const file = join(REPO_ROOT, 'packages', name, 'package.json');
    if (!readdirSync(join(REPO_ROOT, 'packages')).includes(name)) continue;
    const manifest = JSON.parse(readFileSync(file, 'utf8')) as {
      private?: boolean; version?: string; dependencies?: Record<string, string>; devDependencies?: Record<string, string>;
    };
    assert.equal(manifest.private, true, file);
    assert.equal(manifest.version, '0.0.0', file);
    for (const [dependency, version] of Object.entries({ ...manifest.dependencies, ...manifest.devDependencies })) {
      assert.ok(dependency.startsWith('@pxs-gen/'), `${file} depends on ${dependency}`);
      assert.equal(version, '0.0.0', file);
    }
  }
});

test('packed consumer proof refuses every tool resolution token', () => {
  const verifier = readFileSync(join(REPO_ROOT, 'scripts/verify-external-consumer.ts'), 'utf8');
  for (const token of ['cli/', 'mcp/', 'workspace/', 'viewer/']) {
    assert.ok(verifier.includes(`'${token}'`), `external consumer proof is missing ${token}`);
  }
});
