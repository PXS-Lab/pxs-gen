import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test, { type TestContext, mock } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { CliError } from '../src/workspace-commands.ts';
import { runPreview } from '../src/preview.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');
const PREVIEW_SOURCE = resolve(REPO_ROOT, 'packages/cli/src/preview.ts');

type PreviewStub = (options: Record<string, unknown>) => Promise<{
  url: string;
  port: number;
  close(): Promise<void>;
}>;

const shared = globalThis as unknown as { __pxsPreviewStub?: PreviewStub };
let stubUrl = '';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@pxs-gen/viewer' && stubUrl !== '') return { url: stubUrl, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});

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

async function makeDist(t: TestContext): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'pxs-cli-preview-dist-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'runtime/src'), { recursive: true });
  await writeFile(join(root, 'runtime/src/index.js'), 'export const runtimeFixture = true;\n', 'utf8');
  return root;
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

test('preview source uses a literal @pxs-gen/viewer dynamic import', async () => {
  const source = await readFile(PREVIEW_SOURCE, 'utf8');
  assert.match(source, /await import\(['"]@pxs-gen\/viewer['"]\)/);
  assert.doesNotMatch(source, /viewerSpecifier/);
});

test('runPreview calls createViewerServer with port and optional distDir only', async (t) => {
  const stubDir = await mkdtemp(join(tmpdir(), 'pxs-preview-stub-'));
  t.after(() => rm(stubDir, { recursive: true, force: true }));
  const stubPath = join(stubDir, 'viewer-stub.mjs');
  await writeFile(
    stubPath,
    'export async function createViewerServer(options) { return await globalThis.__pxsPreviewStub(options); }\n',
    'utf8',
  );
  stubUrl = pathToFileURL(stubPath).href;
  t.after(() => { stubUrl = ''; });

  const seen: Array<Record<string, unknown>> = [];
  let closed = 0;
  shared.__pxsPreviewStub = async (options) => {
    seen.push(options);
    setImmediate(() => process.emit('SIGINT'));
    return {
      url: 'http://127.0.0.1:5555/',
      port: 5555,
      close: async () => { closed += 1; },
    };
  };
  t.after(() => { delete shared.__pxsPreviewStub; });

  const writes: string[] = [];
  const write = mock.method(process.stdout, 'write', (chunk: string | Uint8Array) => {
    writes.push(String(chunk));
    return true;
  });
  t.after(() => write.mock.restore());

  const distDir = '/tmp/pxs-preview-dist';
  const code = await runPreview(['--port', '0', '--dist', distDir]);
  assert.equal(code, 0);
  assert.deepEqual(seen[0], { port: 0, distDir });
  assert.equal(closed, 1);
  assert.deepEqual(writes, ['http://127.0.0.1:5555/\n']);

  await runPreview(['--port', '4321']);
  assert.deepEqual(seen[1], { port: 4321 });
  assert.equal(Object.hasOwn(seen[1], 'distDir'), false);
  assert.equal(closed, 2);
});

test('preview maps VIEWER_DIST_MISSING through the CLI error contract', async (t) => {
  const emptyDist = await mkdtemp(join(tmpdir(), 'pxs-cli-preview-empty-'));
  t.after(() => rm(emptyDist, { recursive: true, force: true }));
  const child = runCli(['preview', '--port', '0', '--dist', emptyDist]);
  assert.equal(child.status, 2, child.stderr);
  assert.equal(child.stdout, '');
  assert.equal(parseError(child.stderr).code, 'VIEWER_DIST_MISSING');
});

test('runPreview surfaces VIEWER_DIST_MISSING as CliError', async (t) => {
  const stubDir = await mkdtemp(join(tmpdir(), 'pxs-preview-missing-stub-'));
  t.after(() => rm(stubDir, { recursive: true, force: true }));
  const stubPath = join(stubDir, 'viewer-stub.mjs');
  await writeFile(
    stubPath,
    'export async function createViewerServer() { throw Object.assign(new Error("viewer build is missing"), { code: "VIEWER_DIST_MISSING" }); }\n',
    'utf8',
  );
  stubUrl = pathToFileURL(stubPath).href;
  t.after(() => { stubUrl = ''; });
  await assert.rejects(
    () => runPreview(['--port', '0']),
    (error: unknown) => error instanceof CliError
      && error.code === 'VIEWER_DIST_MISSING'
      && error.message === 'viewer build is missing',
  );
});

test('preview CLI prints the static URL and closes cleanly on SIGTERM', { timeout: 15_000 }, async (t) => {
  const distDir = await makeDist(t);
  const child = spawn(process.execPath, [CLI_BIN, 'preview', '--port', '0', '--dist', distDir], {
    cwd: REPO_ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stderr = '';
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (chunk: string) => { stderr += chunk; });
  t.after(() => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
  });

  const line = await new Promise<string>((resolveLine, reject) => {
    let stdout = '';
    const timer = setTimeout(() => reject(new Error(`preview did not print a URL: ${stderr}`)), 10_000);
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      stdout += chunk;
      const newline = stdout.indexOf('\n');
      if (newline !== -1) {
        clearTimeout(timer);
        resolveLine(stdout.slice(0, newline));
      }
    });
    child.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`preview exited early (${code}): ${stderr}`));
    });
  });

  const url = line.trim();
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/$/);
  assert.equal(url.includes('token'), false);
  const page = await fetch(url);
  assert.equal(page.status, 200);
  const api = await fetch(new URL('/api/state', url));
  assert.equal(api.status, 404);
  const favicon = await fetch(new URL('/favicon.ico', url));
  assert.equal(favicon.status, 204);
  assert.equal(await favicon.text(), '');

  child.kill('SIGTERM');
  const [code] = await once(child, 'exit');
  assert.equal(code, 0, stderr);
});
