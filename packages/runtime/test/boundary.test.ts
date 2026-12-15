import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');

const FORBIDDEN = /\b(?:window|document|navigator|HTMLElement|customElements|Date|performance|setTimeout|setInterval|clearTimeout|clearInterval|requestAnimationFrame|cancelAnimationFrame|process|globalThis)\b|Math\s*\.\s*random/;

function sourceFiles(): string[] {
  return readdirSync(SRC).filter((name) => name.endsWith('.ts')).sort();
}

test('runtime src imports only @pxs-gen/protocol and relative paths', () => {
  const files = sourceFiles();
  assert.ok(files.length > 0, 'runtime src must contain source files');
  for (const file of files) {
    const source = readFileSync(join(SRC, file), 'utf8');
    const specifiers = [...source.matchAll(/(?:import|export)[^'"]*?from\s*['"]([^'"]+)['"]/g)].map((match) => match[1]);
    const dynamic = [...source.matchAll(/import\s*\(\s*['"]([^'"]+)['"]\s*\)/g)].map((match) => match[1]);
    assert.ok(!/\brequire\s*\(/.test(source), `${file} uses require`);
    for (const specifier of [...specifiers, ...dynamic]) {
      const allowed = specifier === '@pxs-gen/protocol' || specifier.startsWith('./') || specifier.startsWith('../');
      assert.ok(allowed, `${file} imports forbidden module ${specifier}`);
    }
  }
});

test('runtime src references no DOM global, Date, performance, Math.random, timer or process', () => {
  for (const file of sourceFiles()) {
    const source = readFileSync(join(SRC, file), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/\/\/[^\n]*/g, ' ');
    const match = FORBIDDEN.exec(source);
    assert.equal(match, null, `${file} references forbidden identifier ${match?.[0]}`);
  }
});
