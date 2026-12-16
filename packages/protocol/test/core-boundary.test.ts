import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const SRC_DIR = fileURLToPath(new URL('../src/', import.meta.url));
const VOXEL_SRC_DIR = fileURLToPath(new URL('../../voxel-fixture/src/', import.meta.url));
const DOM_OR_CANVAS_GLOBALS = new Set([
  'window', 'document', 'navigator', 'self', 'HTMLElement', 'HTMLCanvasElement',
  'HTMLImageElement', 'Image', 'ImageData', 'OffscreenCanvas',
  'CanvasRenderingContext2D', 'OffscreenCanvasRenderingContext2D',
  'WebGLRenderingContext', 'requestAnimationFrame', 'cancelAnimationFrame',
  'DOMMatrix', 'DOMParser', 'XMLSerializer', 'localStorage', 'sessionStorage',
]);

function sourceFilesUnder(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...sourceFilesUnder(path));
    else if (entry.name.endsWith('.ts')) files.push(path);
  }
  return files;
}

function parseSource(file: string): ts.SourceFile {
  return ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.ES2023, true);
}

function moduleSpecifiers(source: ts.SourceFile): string[] {
  const specifiers: string[] = [];
  const visit = (node: ts.Node): void => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)
    ) specifiers.push(node.moduleSpecifier.text);
    if (ts.isCallExpression(node)) {
      const isDynamicImport = node.expression.kind === ts.SyntaxKind.ImportKeyword;
      const isRequire = ts.isIdentifier(node.expression) && node.expression.text === 'require';
      const first = node.arguments[0];
      if ((isDynamicImport || isRequire) && first && ts.isStringLiteral(first)) specifiers.push(first.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return specifiers;
}

function identifiers(source: ts.SourceFile): string[] {
  const names: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isIdentifier(node)) names.push(node.text);
    ts.forEachChild(node, visit);
  };
  visit(source);
  return names;
}

test('core and voxel source import no Pixel, DOM, canvas or @pixel-engine module', () => {
  assert.ok(existsSync(VOXEL_SRC_DIR), 'packages/voxel-fixture/src exists');
  const files = [...sourceFilesUnder(SRC_DIR), ...sourceFilesUnder(VOXEL_SRC_DIR)];
  const voxelFiles = files.filter((file) => file.startsWith(VOXEL_SRC_DIR));
  assert.ok(voxelFiles.length > 0, 'packages/voxel-fixture/src has source files');
  for (const file of files) {
    const source = parseSource(file);
    for (const specifier of moduleSpecifiers(source)) {
      assert.doesNotMatch(specifier, /pixel|@pixel-engine/i, `${file} imports ${specifier}`);
    }
    for (const name of identifiers(source)) {
      assert.ok(!DOM_OR_CANVAS_GLOBALS.has(name), `${file} references DOM or canvas global ${name}`);
    }
  }
});

test('protocol declares no runtime dependency', () => {
  const manifest = JSON.parse(readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8')) as {
    dependencies?: Record<string, string>;
    optionalDependencies?: Record<string, string>;
    peerDependencies?: Record<string, string>;
  };
  assert.deepEqual(Object.keys(manifest.dependencies ?? {}), []);
  assert.deepEqual(Object.keys(manifest.optionalDependencies ?? {}), []);
  assert.deepEqual(Object.keys(manifest.peerDependencies ?? {}), []);
});
