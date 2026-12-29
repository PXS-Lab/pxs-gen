import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { get as httpGet } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test, { type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const CLI_BIN = join(REPO_ROOT, 'packages/cli/src/bin.ts');

function makeRig(id: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schemaVersion: 'pxs-rig-character/1',
    id,
    profile: 'side_chibi_64',
    cell: 64,
    viewport: { width: 64, height: 64, baseOffsetY: 0 },
    actions: {
      idle: {
        id: 'idle',
        frameDurationMs: 120,
        loop: true,
        strip: {
          width: 64,
          height: 64,
          transparentIndex: 0,
          palette: [[0, 0, 0], [255, 255, 255]],
          indices: '',
          codec: 'raw-b64/1',
        },
        sockets: [],
      },
    },
    weapons: {},
    hats: {},
    outfits: {},
    ...extra,
  };
}

function writeJson(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value)}\n`, 'utf8');
}

function makeTemp(t: TestContext, prefix: string): string {
  const root = mkdtempSync(join(tmpdir(), prefix));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function makeDist(root: string): string {
  const distDir = join(root, 'dist');
  for (const vendor of ['runtime', 'render-canvas2d']) {
    const srcDir = join(distDir, vendor, 'src');
    mkdirSync(srcDir, { recursive: true });
    writeFileSync(join(srcDir, 'index.js'), 'export {};\n', 'utf8');
  }
  return distDir;
}

function runCliSync(args: readonly string[]) {
  return spawnSync(process.execPath, [CLI_BIN, ...args], { cwd: REPO_ROOT, encoding: 'utf8', timeout: 30_000 });
}

function fetchJson(url: string): Promise<{ status: number; body: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    httpGet(url, (response) => {
      let text = '';
      response.setEncoding('utf8');
      response.on('data', (chunk: string) => { text += chunk; });
      response.on('end', () => {
        try {
          resolve({ status: response.statusCode ?? 0, body: JSON.parse(text) as Record<string, unknown> });
        } catch (error) {
          reject(error);
        }
      });
    }).on('error', reject);
  });
}

async function startPreviewServer(
  t: TestContext,
  args: readonly string[],
): Promise<{ url: string; child: ChildProcess; stop(): Promise<void> }> {
  const child = spawn(process.execPath, [CLI_BIN, 'preview', ...args], {
    cwd: REPO_ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let resolveUrl!: (url: string) => void;
  let rejectUrl!: (error: Error) => void;
  const promise = new Promise<string>((res, rej) => { resolveUrl = res; rejectUrl = rej; });
  let stdout = '';
  let stderr = '';
  let settled = false;
  child.stdout!.setEncoding('utf8');
  child.stdout!.on('data', (chunk: string) => {
    stdout += chunk;
    const newline = stdout.indexOf('\n');
    if (!settled && newline !== -1) {
      settled = true;
      resolveUrl(stdout.slice(0, newline).trim());
    }
  });
  child.stderr!.setEncoding('utf8');
  child.stderr!.on('data', (chunk: string) => { stderr += chunk; });
  child.once('exit', (code) => {
    if (!settled) {
      settled = true;
      rejectUrl(new Error(`preview exited early (${code}): ${stderr}`));
    }
  });

  const stop = async (): Promise<void> => {
    if (child.exitCode !== null || child.signalCode !== null) return;
    const exitPromise = once(child, 'exit');
    child.kill('SIGTERM');
    const [code] = (await exitPromise) as [number | null, NodeJS.Signals | null];
    assert.equal(code, 0, `expected clean exit 0 after SIGTERM, got ${String(code)} (${stderr})`);
  };
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill('SIGKILL');
      await once(child, 'exit');
    }
  });

  const url = await promise;
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/$/, 'server prints loopback URL on an ephemeral port');
  assert.notEqual(new URL(url).port, '4173', 'tests never bind :4173');
  return { url, child, stop };
}

test('preview server accepts --bundle .pxsrig with --port/--dist/--slots-file and serves primary user rig', { timeout: 40_000 }, async (t) => {
  const root = makeTemp(t, 'pxs-preview-bundle-');
  const distDir = makeDist(root);
  const bundlePath = join(root, 'hero.pxsrig');
  writeJson(bundlePath, makeRig('user_hero', { defaultOutfit: 'hero_cloak' }));
  const slotsFile = join(root, 'slots.json');

  const running = await startPreviewServer(t, [
    '--bundle', bundlePath,
    '--port', '0',
    '--dist', distDir,
    '--slots-file', slotsFile,
  ]);
  t.after(() => running.stop());

  const manifestRes = await fetchJson(new URL('/api/rigs', running.url).href);
  assert.equal(manifestRes.status, 200);
  const manifest = manifestRes.body as unknown as { schemaVersion: string; rigs: { id: string; data: string; default?: boolean }[] };
  assert.equal(manifest.schemaVersion, 'pxs-rigs-manifest/1');
  assert.equal(manifest.rigs.length, 10);
  assert.equal(manifest.rigs[0]!.id, 'user_hero');
  assert.equal(manifest.rigs[0]!.default, true);
  assert.equal(manifest.rigs.slice(1).some((rig) => rig.default === true), false);

  const rigRes = await fetchJson(new URL(`/api/rigs/${manifest.rigs[0]!.id}`, running.url).href);
  assert.equal(rigRes.status, 200);
  assert.equal(rigRes.body.id, 'user_hero');
  assert.equal(rigRes.body.defaultOutfit, 'hero_cloak');

  const slotsRes = await fetchJson(new URL('/api/slots', running.url).href);
  assert.equal(slotsRes.status, 200, 'read/write slots endpoint active alongside user rig loading');
  await running.stop();
});

test('preview server combines --bundle and --dir (root + one-level scan, schema validated)', { timeout: 60_000 }, async (t) => {
  const root = makeTemp(t, 'pxs-preview-dir-');
  const distDir = makeDist(root);
  const rigsDir = join(root, 'rigs');
  const bundlePath = join(root, 'main.rig.json');
  writeJson(bundlePath, makeRig('combined_main'));
  writeJson(join(rigsDir, 'rig.json'), makeRig('dir_root_rig'));
  writeJson(join(rigsDir, 'sub', 'extra.pxsrig'), makeRig('dir_sub_pxs'));
  writeJson(join(rigsDir, 'sub', 'deeper', 'skip.rig.json'), makeRig('dir_too_deep'));
  writeJson(join(rigsDir, 'wrong-schema.rig.json'), { schemaVersion: 'wrong/1', id: 'dir_wrong_schema' });
  writeJson(join(rigsDir, 'plain.json'), makeRig('dir_plain_json'));

  const dirOnly = await startPreviewServer(t, ['--dir', rigsDir, '--port', '0', '--dist', distDir]);
  t.after(() => dirOnly.stop());
  const dirOnlyManifest = (await fetchJson(new URL('/api/rigs', dirOnly.url).href)).body as unknown as {
    rigs: { id: string; default?: boolean }[];
  };
  assert.deepEqual(
    dirOnlyManifest.rigs.slice(0, 2).map((rig) => rig.id),
    ['dir_root_rig', 'dir_sub_pxs'],
  );
  assert.equal(dirOnlyManifest.rigs[0]!.default, true);
  assert.equal(dirOnlyManifest.rigs.length, 11, 'only valid rig.json/*.rig.json/*.pxsrig from root and one-level subdirs');
  await dirOnly.stop();

  const combined = await startPreviewServer(t, [
    '--bundle', bundlePath,
    '--dir', rigsDir,
    '--port', '0',
    '--dist', distDir,
  ]);
  t.after(() => combined.stop());
  const combinedManifest = (await fetchJson(new URL('/api/rigs', combined.url).href)).body as unknown as {
    rigs: { id: string; default?: boolean }[];
  };
  assert.deepEqual(
    combinedManifest.rigs.slice(0, 3).map((rig) => rig.id),
    ['combined_main', 'dir_root_rig', 'dir_sub_pxs'],
  );
  assert.equal(combinedManifest.rigs[0]!.default, true);
  assert.equal(combinedManifest.rigs.filter((rig) => rig.default === true).length, 1);
  await combined.stop();
});

test('preview rejects invalid --bundle in server mode and --dir with duplicate flags or bad HTML flag mixing', (t) => {
  const root = makeTemp(t, 'pxs-preview-rejects-');
  const distDir = makeDist(root);
  const wrongSchema = join(root, 'wrong.json');
  writeJson(wrongSchema, { schemaVersion: 'other/1', id: 'bad' });
  const bundlePath = join(root, 'ok.json');
  writeJson(bundlePath, makeRig('ok_rig'));
  const outPath = join(root, 'out.html');

  const badBundle = runCliSync(['preview', '--bundle', wrongSchema, '--port', '0', '--dist', distDir]);
  assert.notEqual(badBundle.status, 0);
  assert.equal(badBundle.stdout, '');
  const parsedError = JSON.parse(badBundle.stderr) as { code: string; message: string };
  assert.equal(parsedError.code, 'VIEWER_RIG_INVALID');
  assert.match(parsedError.message, /pxs-rig-character\/1/);

  for (const extra of [['--dir', root, '--dir', root], ['--dir']] as const) {
    const res = runCliSync(['preview', '--bundle', bundlePath, ...extra, '--port', '0']);
    assert.notEqual(res.status, 0, extra.join(' '));
    assert.match(res.stderr, /USAGE|duplicate flag/);
  }
  const missingDir = runCliSync(['preview', '--dir', join(root, 'no-such-dir'), '--port', '0', '--dist', distDir]);
  assert.notEqual(missingDir.status, 0);
  assert.match(missingDir.stderr, /VIEWER_RIG_PATH_INVALID/);

  const outMissingBundle = runCliSync(['preview', '--out-html', outPath]);
  assert.notEqual(outMissingBundle.status, 0);
  assert.match(outMissingBundle.stderr, /missing required flag --bundle/);
  assert.equal(existsSync(outPath), false);

  for (const serverFlag of [
    ['--port', '0'],
    ['--dist', distDir],
    ['--slots-file', join(root, 's.json')],
    ['--dir', root],
  ]) {
    const res = runCliSync(['preview', '--bundle', bundlePath, '--out-html', outPath, ...serverFlag]);
    assert.notEqual(res.status, 0, serverFlag[0]);
    assert.match(res.stderr, /cannot mix --out-html preview flags with server flags/);
    assert.equal(existsSync(outPath), false);
  }

  for (const htmlOnly of [['--vfx', join(root, 'vfx.json')], ['--with-default-vfx'], ['--title', 'OnlyHtml']]) {
    const res = runCliSync(['preview', '--bundle', bundlePath, ...htmlOnly]);
    assert.notEqual(res.status, 0, htmlOnly[0]);
    assert.match(res.stderr, /HTML-only|missing required flag --out-html/);
  }

  const htmlOk = runCliSync(['preview', '--bundle', bundlePath, '--out-html', outPath, '--with-default-vfx', '--title', 'Offline Rig']);
  assert.equal(htmlOk.status, 0, htmlOk.stderr);
  const html = readFileSync(outPath, 'utf8');
  assert.match(html, /Offline Rig/);
});
