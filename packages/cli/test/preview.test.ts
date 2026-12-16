import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcessByStdio } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import type { Readable } from 'node:stream';
import test, { type TestContext } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { CharacterWorkspace } from '@pxs-gen/workspace';

import { SIMULATOR_TREE } from '../../../fixtures/behavior-tree.ts';
import { SHARED_BUNDLE } from '../../../fixtures/shared-character.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = join(REPO_ROOT, 'packages/cli/src/bin.ts');
const CLI_MODULE = join(REPO_ROOT, 'packages/cli/src/cli.ts');

async function makeWorkspace(t: TestContext): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'pxs-gen-preview-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const { parts, ...character } = SHARED_BUNDLE;
  const files: Record<string, string> = { 'character.json': JSON.stringify(character) };
  for (const id of Object.keys(parts).sort()) files[`parts/${id}.json`] = JSON.stringify(parts[id]);
  files['bt.json'] = JSON.stringify(SIMULATOR_TREE);
  await CharacterWorkspace.create(root, files);
  return root;
}

async function launchPreview(t: TestContext, workspace: string): Promise<{
  child: ChildProcessByStdio<null, Readable, Readable>;
  url: string;
  exited: Promise<[number | null, NodeJS.Signals | null]>;
  stdout: () => string;
  stderr: () => string;
}> {
  const child = spawn(process.execPath, [CLI_BIN, 'preview', workspace, '--port', '0'], {
    cwd: REPO_ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stdout = '';
  let stderr = '';
  child.stdout.setEncoding('utf8').on('data', (chunk: string) => { stdout += chunk; });
  child.stderr.setEncoding('utf8').on('data', (chunk: string) => { stderr += chunk; });
  const exited = once(child, 'exit') as Promise<[number | null, NodeJS.Signals | null]>;
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null && child.pid !== undefined) {
      child.kill('SIGTERM');
      await exited;
    }
  });
  let spawnError: Error | undefined;
  child.once('error', (error) => { spawnError = error; });
  const lines = createInterface({ input: child.stdout });
  for await (const line of lines) {
    if (line.startsWith('http://127.0.0.1:')) break;
  }
  const url = stdout.split('\n')[0]?.trim() ?? '';
  lines.close();
  if (spawnError) throw spawnError;
  if (!url.startsWith('http://127.0.0.1:')) {
    throw new Error(`preview exited before printing a URL (${String(child.exitCode)} ${String(child.signalCode)}): ${stderr}`);
  }
  return { child, url, exited, stdout: () => stdout, stderr: () => stderr };
}

test('F14 preview serves the tokenized loopback viewer and exits cleanly on SIGTERM', { timeout: 15_000 }, async (t) => {
  const workspace = await makeWorkspace(t);
  const preview = await launchPreview(t, workspace);
  const url = new URL(preview.url);
  assert.equal(url.hostname, '127.0.0.1');
  assert.equal(url.protocol, 'http:');
  const token = new URLSearchParams(url.hash.slice(1)).get('token');
  assert.ok(token);

  const unauthorized = await fetch(`${url.origin}/api/state`);
  assert.equal(unauthorized.status, 401);
  const response = await fetch(`${url.origin}/api/state`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(response.status, 200);
  const state = await response.json() as { bundle: { id: string }; tree: { id: string } };
  assert.equal(state.bundle.id, SHARED_BUNDLE.id);
  assert.equal(state.tree.id, SIMULATOR_TREE.id);

  preview.child.kill('SIGTERM');
  const [code, signal] = await preview.exited;
  assert.equal(code, 0);
  assert.equal(signal, null);
  assert.equal(preview.stdout().trim().split('\n').length, 1);
  assert.equal(preview.stderr(), '');
});

test('preview reports VIEWER_DIST_MISSING with exit 2', async (t) => {
  const workspace = await makeWorkspace(t);
  const distDir = resolve(workspace, 'missing-dist');
  const script = [
    `import { main } from ${JSON.stringify(pathToFileURL(CLI_MODULE).href)};`,
    `process.exitCode = await main(${JSON.stringify(['preview', workspace, '--port', '0'])}, ${JSON.stringify({ distDir })});`,
  ].join('\n');
  const result = spawnSync(process.execPath, ['--input-type=module', '--eval', script], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  assert.equal(result.status, 2);
  assert.equal(result.stdout, '');
  assert.equal(JSON.parse(result.stderr).code, 'VIEWER_DIST_MISSING');
});
