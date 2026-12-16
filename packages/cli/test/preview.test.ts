import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');

function runCli(args: string[]): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [CLI_BIN, ...args], { cwd: REPO_ROOT, encoding: 'utf8' });
}

function parseError(stderr: string): { code: string; message: string; details: unknown } {
  const error = JSON.parse(stderr) as { code: string; message: string; details: unknown };
  assert.equal(typeof error.code, 'string');
  assert.equal(typeof error.message, 'string');
  assert.ok(Object.hasOwn(error, 'details'));
  return error;
}

test('preview CLI accepts only the static server flags and rejects positional workspace args', () => {
  const cases = [
    ['/tmp/some-workspace'],
    ['--workspace', '/tmp/some-workspace'],
    ['--port', '0', '--port', '1'],
    ['--port'],
    ['--port', '99999'],
    ['--port', 'not-a-number'],
    ['--dist'],
    ['--dist', 'a', '--dist', 'b'],
    ['--unknown'],
  ];
  for (const args of cases) {
    const child = runCli(['preview', ...args]);
    assert.equal(child.status, 1, `${args.join(' ')}: ${child.stderr}`);
    assert.equal(child.stdout, '');
    assert.equal(parseError(child.stderr).code, 'USAGE', args.join(' '));
  }
});
