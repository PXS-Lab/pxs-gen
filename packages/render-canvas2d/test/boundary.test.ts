import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const ALLOWED_WORKSPACES = new Set(['@pxs-gen/protocol', '@pxs-gen/pixel', '@pxs-gen/runtime']);
const DOM_GLOBALS = /\b(?:window|document|navigator|HTMLElement|customElements|ImageData|HTMLCanvasElement|OffscreenCanvas|CanvasRenderingContext2D)\b/;

function sourceFiles(dir = SRC): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...sourceFiles(path));
    else if (entry.isFile() && entry.name.endsWith('.ts')) files.push(path);
  }
  return files.sort();
}

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ');
}

test('render-canvas2d src imports only @pxs-gen workspaces and relative paths', () => {
  const files = sourceFiles();
  assert.ok(files.length > 0, 'render-canvas2d src must contain source files');
  for (const path of files) {
    const name = relative(SRC, path);
    const source = readFileSync(path, 'utf8');
    const from = [...source.matchAll(/(?:import|export)[^'"]*?from\s*['"]([^'"]+)['"]/g)].map((match) => match[1]);
    const sideEffect = [...source.matchAll(/(?:^|[;\n])\s*import\s*(?:type\s+)?['"]([^'"]+)['"]/g)].map((match) => match[1]);
    const dynamic = [...source.matchAll(/import\s*\(\s*['"]([^'"]+)['"]\s*\)/g)].map((match) => match[1]);
    assert.ok(!/\brequire\s*\(/.test(source), `${name} uses require`);
    for (const specifier of [...from, ...sideEffect, ...dynamic]) {
      const allowed =
        ALLOWED_WORKSPACES.has(specifier) || specifier.startsWith('./') || specifier.startsWith('../');
      assert.ok(allowed, `${name} imports forbidden module ${specifier}`);
    }
  }
});

test('renderer.ts and controller.ts reference no DOM global', () => {
  for (const file of ['renderer.ts', 'controller.ts']) {
    const source = stripComments(readFileSync(join(SRC, file), 'utf8'));
    const match = DOM_GLOBALS.exec(source);
    assert.equal(match, null, `${file} references DOM global ${match?.[0]}`);
  }
});

test('element.ts references DOM globals only inside function bodies', () => {
  const source = stripComments(readFileSync(join(SRC, 'element.ts'), 'utf8'));
  const start = source.indexOf('function definePxsCharacter');
  assert.notEqual(start, -1, 'element.ts defines definePxsCharacter');
  const open = source.indexOf('{', start);
  let depth = 0;
  let close = -1;
  for (let index = open; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1;
    else if (source[index] === '}') {
      depth -= 1;
      if (depth === 0) {
        close = index;
        break;
      }
    }
  }
  assert.ok(close > open, 'definePxsCharacter body is closed');
  const body = source.slice(open + 1, close);
  const outside = source.slice(0, open + 1) + source.slice(close);
  const outsideMatch = DOM_GLOBALS.exec(outside);
  assert.equal(
    outsideMatch,
    null,
    `element.ts references DOM global outside definePxsCharacter: ${outsideMatch?.[0]}`,
  );
  assert.ok(DOM_GLOBALS.test(body), 'element.ts DOM access is inside definePxsCharacter');
});
