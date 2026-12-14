/**
 * Zero-chemistry product graph checks: static import scan over all package
 * sources plus a child Node process importing the three package entries.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PACKAGE_NAMES = ['protocol', 'pixel'] as const; // Layer 2 appends 'migration'.

function forbiddenReason(target: string): string | null {
  if (target.startsWith('@pixel-engine/')) return 'legacy @pixel-engine specifier';
  if (/chemistry/i.test(target)) return 'chemistry path';
  if (/PixelAlchemist/i.test(target)) return 'PixelAlchemist path';
  return null;
}

function forbiddenUrlReason(url: string): string | null {
  if (!url.startsWith('file:')) return null;
  const segments = relative(REPO_ROOT, fileURLToPath(url)).split(sep);
  if (segments.includes('@pixel-engine')) return 'legacy @pixel-engine specifier';
  if (segments.some((segment) => /chemistry/i.test(segment))) return 'chemistry path';
  if (segments.some((segment) => /PixelAlchemist/i.test(segment))) return 'PixelAlchemist path';
  return null;
}

function sourceFiles(dir: string): string[] {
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
    node.moduleSpecifier &&
    ts.isStringLiteral(node.moduleSpecifier)
  ) {
    return node.moduleSpecifier.text;
  }
  if (ts.isCallExpression(node) && node.arguments.length > 0) {
    const first = node.arguments[0];
    if (!ts.isStringLiteralLike(first)) return null;
    if (node.expression.kind === ts.SyntaxKind.ImportKeyword) return first.text;
    if (ts.isIdentifier(node.expression) && node.expression.text === 'require') return first.text;
  }
  if (
    ts.isImportEqualsDeclaration(node) &&
    ts.isExternalModuleReference(node.moduleReference) &&
    ts.isStringLiteral(node.moduleReference.expression)
  ) {
    return node.moduleReference.expression.text;
  }
  return null;
}

function walk(node: ts.Node, visit: (node: ts.Node) => void): void {
  visit(node);
  ts.forEachChild(node, (child) => walk(child, visit));
}

const CHILD_HOOK_PROBE = `
import { registerHooks } from 'node:module';
const resolutions = [];
registerHooks({
  resolve(specifier, context, nextResolve) {
    const result = nextResolve(specifier, context);
    resolutions.push({ specifier, url: result.url });
    return result;
  },
});
// Dynamic imports are required so the resolve hook records the package graph.
const protocol = await import('@pxs-gen/protocol');
const pixel = await import('@pxs-gen/pixel');
if (process.env.PXS_PROBE_SPECIFIER) await import(process.env.PXS_PROBE_SPECIFIER);
console.log(JSON.stringify({
  loaded: [
    typeof protocol.validateBundle,
    typeof pixel.compilePixelCharacter,
  ],
  resolutions,
}));
`;

test('package sources import no legacy, chemistry or PixelAlchemist module', () => {
  const files = PACKAGE_NAMES.flatMap((name) => sourceFiles(resolve(REPO_ROOT, 'packages', name, 'src')));
  assert.ok(files.length > 0, 'src files were scanned');

  const violations: string[] = [];
  for (const file of files) {
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    walk(source, (node) => {
      const specifier = importSpecifier(node);
      if (specifier === null) return;
      const reason = forbiddenReason(specifier);
      if (reason) violations.push(`${file}: ${reason} "${specifier}"`);
    });
  }
  assert.deepEqual(violations, []);
});

test('importing all package entries resolves zero forbidden URLs', () => {
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', CHILD_HOOK_PROBE], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  assert.equal(child.status, 0, child.stderr || child.stdout);
  const result = JSON.parse(child.stdout.trim()) as {
    loaded: string[];
    resolutions: Array<{ specifier: string; url: string }>;
  };
  assert.deepEqual(result.loaded, ['function', 'function']);

  const resolvedSpecifiers = result.resolutions.map((entry) => entry.specifier);
  for (const name of PACKAGE_NAMES) {
    assert.ok(resolvedSpecifiers.includes(`@pxs-gen/${name}`), `${name} package entry resolved`);
  }
  const forbidden = result.resolutions.filter(
    (entry) => forbiddenReason(entry.specifier) !== null || forbiddenUrlReason(entry.url) !== null,
  );
  assert.deepEqual(forbidden, []);
});

test('runtime resolve hook reports a forbidden module URL', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pxs-chemistry-'));
  try {
    const forbiddenFile = join(dir, 'forbidden.mjs');
    writeFileSync(forbiddenFile, 'export const forbidden = true;\n', 'utf8');
    const child = spawnSync(process.execPath, ['--input-type=module', '-e', CHILD_HOOK_PROBE], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      env: { ...process.env, PXS_PROBE_SPECIFIER: pathToFileURL(forbiddenFile).href },
    });
    assert.equal(child.status, 0, child.stderr || child.stdout);
    const result = JSON.parse(child.stdout.trim()) as {
      resolutions: Array<{ specifier: string; url: string }>;
    };
    const reasons = result.resolutions
      .map((entry) => forbiddenUrlReason(entry.url))
      .filter((reason): reason is string => reason !== null);
    assert.deepEqual(reasons, ['chemistry path']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
