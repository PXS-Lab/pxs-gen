import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CORE = ['protocol', 'pixel', 'runtime', 'render-canvas2d'];
const NEW_PACKAGES = ['craft', 'bakery'] as const;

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
  const forbidden = ['craft', 'bakery', 'workspace', 'cli', 'mcp', 'voxel'].map((name) => `@pxs-gen/${name}`);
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

test('craft and bakery manifests keep the settled dependency boundary', () => {
  const craft = JSON.parse(readFileSync(join(REPO_ROOT, 'packages/craft/package.json'), 'utf8')) as {
    private?: boolean; version?: string; type?: string; exports?: Record<string, string>;
    dependencies?: Record<string, string>; devDependencies?: Record<string, string>;
  };
  const bakery = JSON.parse(readFileSync(join(REPO_ROOT, 'packages/bakery/package.json'), 'utf8')) as typeof craft;
  for (const manifest of [craft, bakery]) {
    assert.equal(manifest.private, true);
    assert.equal(manifest.version, '0.0.0');
    assert.equal(manifest.type, 'module');
    assert.deepEqual(manifest.exports, { '.': './src/index.ts' });
    assert.deepEqual(manifest.devDependencies ?? {}, {});
  }
  assert.ok(Object.keys(craft.dependencies ?? {}).every((dep) => ['@pxs-gen/protocol', '@pxs-gen/pixel'].includes(dep)));
  assert.ok(Object.keys(bakery.dependencies ?? {}).every((dep) => ['@pxs-gen/protocol', '@pxs-gen/pixel', '@pxs-gen/craft'].includes(dep)));
  for (const pkg of ['cli', 'mcp']) {
    const manifest = JSON.parse(readFileSync(join(REPO_ROOT, 'packages', pkg, 'package.json'), 'utf8')) as { dependencies?: Record<string, string> };
    assert.equal(manifest.dependencies?.['@pxs-gen/bakery'], '0.0.0', `${pkg} depends on bakery`);
  }
});

test('craft and bakery sources stay isolated, DOM-free and license-clean', () => {
  const craftFiles = sourceFiles(join(REPO_ROOT, 'packages/craft/src'));
  const bakeryFiles = sourceFiles(join(REPO_ROOT, 'packages/bakery/src'));
  assert.ok(craftFiles.length > 0 && bakeryFiles.length > 0);
  const forbiddenLicense = /PixelAlchemist|FrameMill|framebench|GPL/;
  for (const file of [...craftFiles, ...bakeryFiles]) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), forbiddenLicense, relative(REPO_ROOT, file));
  }
  for (const file of craftFiles) {
    for (const entry of imports(file)) {
      assert.equal(['@pxs-gen/bakery', '@pxs-gen/workspace', '@pxs-gen/cli', '@pxs-gen/mcp', '@pxs-gen/voxel'].includes(entry.specifier), false,
        `${relative(REPO_ROOT, file)}:${entry.line} imports ${entry.specifier}`);
      if (entry.specifier.startsWith('node:')) {
        assert.ok(entry.specifier === 'node:crypto' || (entry.specifier === 'node:zlib' && file.endsWith('aseprite.ts')),
          `${relative(REPO_ROOT, file)}:${entry.line} imports ${entry.specifier}`);
      }
    }
  }
  for (const file of bakeryFiles) {
    for (const entry of imports(file)) {
      assert.equal(['@pxs-gen/workspace', '@pxs-gen/cli', '@pxs-gen/mcp', '@pxs-gen/voxel'].includes(entry.specifier), false,
        `${relative(REPO_ROOT, file)}:${entry.line} imports ${entry.specifier}`);
      assert.equal(entry.specifier.startsWith('node:'), false, `${relative(REPO_ROOT, file)}:${entry.line} imports ${entry.specifier}`);
    }
  }
  const probe = `
const before = new Set(Object.getOwnPropertyNames(globalThis));
const bakery = await import('@pxs-gen/bakery');
const craft = await import('@pxs-gen/craft');
const defined = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLCanvasElement', 'CanvasRenderingContext2D']
  .filter((name) => !before.has(name) && Object.prototype.hasOwnProperty.call(globalThis, name));
console.log(JSON.stringify({ defined, bake: typeof bakery.bakeCharacter, vox: typeof bakery.assertVoxProjectionCorrespondence, audit: typeof craft.auditCraft }));
`;
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', probe], { cwd: REPO_ROOT, encoding: 'utf8' });
  assert.equal(child.status, 0, child.stderr || child.stdout);
  const parsed = JSON.parse(child.stdout.trim()) as { defined: string[]; bake: string; vox: string; audit: string };
  assert.deepEqual(parsed, { defined: [], bake: 'function', vox: 'function', audit: 'function' });
});
