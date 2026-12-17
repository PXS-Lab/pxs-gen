import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import type { TestContext } from 'node:test';

import { canonicalStringify } from '@pxs-gen/protocol';
import { buildCharacterGuide, decodePng } from '@pxs-gen/workspace';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');
const FILES = [
  'character-whitebox.png',
  'character-slot-regions.png',
  'character-anchor-grid.png',
  'prompt-template.md',
  'prompt-template.json',
] as const;

function runCli(args: string[]): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [CLI_BIN, ...args], { cwd: REPO_ROOT, encoding: 'utf8' });
}

function tempDir(t: TestContext): string {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-cli-guide-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function parseError(stderr: string): { code: string; message: string; details: unknown } {
  const lines = stderr.trimEnd().split('\n');
  assert.equal(lines.length, 1, `expected a single canonical stderr line: ${stderr}`);
  const error = JSON.parse(stderr) as { code: string; message: string; details: unknown };
  assert.equal(stderr, `${canonicalStringify(error)}\n`);
  assert.deepEqual(Object.keys(error).sort(), ['code', 'details', 'message']);
  assert.equal(error.code, 'USAGE');
  return error;
}

test('guide --subject character writes the three PNGs and both prompt templates and prints canonical stdout', (t: TestContext) => {
  const out = join(tempDir(t), 'guides');
  const child = runCli(['guide', '--subject', 'character', '--out', out]);
  assert.equal(child.status, 0, child.stderr || child.stdout);
  assert.equal(child.stderr, '');
  const expected = buildCharacterGuide({ background: 'transparent', scale: 4 });
  const result: unknown = JSON.parse(child.stdout);
  assert.equal(child.stdout, `${canonicalStringify(result)}\n`);
  assert.deepEqual(result, {
    out,
    files: [...FILES],
    schema: 'pxs-gen/prompt-template/1',
  });
  assert.deepEqual(readdirSync(out).sort(), [...FILES].sort());
  for (const image of expected.images) {
    assert.deepEqual(readFileSync(join(out, image.name)), Buffer.from(image.png));
  }
  assert.equal(readFileSync(join(out, 'prompt-template.md'), 'utf8'), expected.prompt.text);
  assert.equal(readFileSync(join(out, 'prompt-template.json'), 'utf8'), canonicalStringify(expected.prompt));
});

test('guide --subject defaults to character and honors --bg and --scale', (t: TestContext) => {
  const out = join(tempDir(t), 'guides');
  const child = runCli(['guide', '--out', out, '--bg', '#ff00ff', '--scale', '2']);
  assert.equal(child.status, 0, child.stderr || child.stdout);
  assert.equal(child.stderr, '');
  const expected = buildCharacterGuide({ background: '#ff00ff', scale: 2 });
  const result = JSON.parse(child.stdout) as { out: string; files: string[]; schema: string };
  assert.deepEqual(result, { out, files: [...FILES], schema: 'pxs-gen/prompt-template/1' });
  const whitebox = readFileSync(join(out, 'character-whitebox.png'));
  assert.deepEqual(whitebox, Buffer.from(expected.images[0]!.png));
  const decoded = decodePng(whitebox);
  assert.equal(decoded.width, 128);
  assert.equal(decoded.height, 128);
  assert.deepEqual([...decoded.rgba.slice(0, 4)], [255, 0, 255, 255]);
  assert.equal(readFileSync(join(out, 'prompt-template.json'), 'utf8'), canonicalStringify(expected.prompt));
});

test('guide rejects invalid usage flags with exit code 1 and canonical stderr', (t: TestContext) => {
  const root = tempDir(t);
  const cases: string[][] = [
    ['guide', '--subject', 'character', '--out', join(root, 'a'), '--scale', '9'],
    ['guide', '--subject', 'character', '--out', join(root, 'b'), '--scale', '0'],
    ['guide', '--subject', 'character', '--out', join(root, 'c'), '--scale', '2.5'],
    ['guide', '--subject', 'character', '--out', join(root, 'd'), '--bg', '#12345g'],
    ['guide', '--subject', 'character', '--out', join(root, 'e'), '--bg', 'blue'],
    ['guide', '--subject', 'character', '--out', join(root, 'f'), '--bogus'],
    ['guide', '--subject', 'dragon', '--out', join(root, 'g')],
    ['guide', '--subject', 'character'],
  ];
  for (const args of cases) {
    const child = runCli(args);
    assert.equal(child.status, 1, `${args.join(' ')} exits 1: ${child.stderr}`);
    assert.equal(child.stdout, '');
    const error = parseError(child.stderr);
    assert.equal(typeof error.message, 'string');
    assert.ok(error.message.length > 0);
  }
  assert.equal(existsSync(join(root, 'a')), false);
});
