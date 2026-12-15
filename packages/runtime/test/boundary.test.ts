import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');

const FORBIDDEN = /\b(?:window|document|navigator|HTMLElement|customElements|Date|performance|setTimeout|setInterval|clearTimeout|clearInterval|requestAnimationFrame|cancelAnimationFrame|process|globalThis)\b|Math\s*\.\s*random/;

function sourceFiles(dir = SRC): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...sourceFiles(path));
    else if (entry.isFile() && entry.name.endsWith('.ts')) files.push(path);
  }
  return files.sort();
}

test('runtime src imports only @pxs-gen/protocol and relative paths', () => {
  const files = sourceFiles();
  assert.ok(files.length > 0, 'runtime src must contain source files');
  for (const path of files) {
    const name = relative(SRC, path);
    const source = readFileSync(path, 'utf8');
    const from = [...source.matchAll(/(?:import|export)[^'"]*?from\s*['"]([^'"]+)['"]/g)].map((match) => match[1]);
    const sideEffect = [...source.matchAll(/(?:^|[;\n])\s*import\s*(?:type\s+)?['"]([^'"]+)['"]/g)].map((match) => match[1]);
    const dynamic = [...source.matchAll(/import\s*\(\s*['"]([^'"]+)['"]\s*\)/g)].map((match) => match[1]);
    assert.ok(!/\brequire\s*\(/.test(source), `${name} uses require`);
    for (const specifier of [...from, ...sideEffect, ...dynamic]) {
      const allowed = specifier === '@pxs-gen/protocol' || specifier.startsWith('./') || specifier.startsWith('../');
      assert.ok(allowed, `${name} imports forbidden module ${specifier}`);
    }
  }
});

test('runtime src references no DOM global, Date, performance, Math.random, timer or process', () => {
  for (const path of sourceFiles()) {
    const name = relative(SRC, path);
    const source = readFileSync(path, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/\/\/[^\n]*/g, ' ');
    const match = FORBIDDEN.exec(source);
    assert.equal(match, null, `${name} references forbidden identifier ${match?.[0]}`);
  }
});
