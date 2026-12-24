import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, symlink, unlink, writeFile } from 'node:fs/promises';
import { request as httpRequest, type IncomingHttpHeaders } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';

import { createViewerServer, isAllowedRequest, type ViewerServer } from '../src/index.ts';

const BUILTIN_IDS = [
  'side_chibi_64_mvp',
  'cozy_48_pilot',
  'studio_64_pilot',
  'cozy_48_iso8',
  'studio_64_iso8',
  'chibi_32_iso8',
  'heroic_128_pilot',
  'quad_pet_64_shiba',
] as const;

interface RawResponse {
  status: number;
  headers: IncomingHttpHeaders;
  body: string;
}

interface ManifestRig {
  id: string;
  profile: string;
  label: string;
  data: string;
  default?: boolean;
}

function makeRig(id: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schemaVersion: 'pxs-rig-character/1',
    id,
    profile: 'side_chibi_64',
    cell: 64,
    viewport: { width: 64, height: 64, baseOffsetY: 0 },
    actions: { idle: { id: 'idle' } },
    ...extra,
  };
}

async function makeDist(root: string): Promise<string> {
  const distDir = join(root, 'dist');
  for (const vendor of ['runtime', 'render-canvas2d']) {
    await mkdir(join(distDir, vendor, 'src'), { recursive: true });
    await writeFile(join(distDir, vendor, 'src/index.js'), 'export {};\n', 'utf8');
  }
  return distDir;
}

async function startServer(
  t: TestContext,
  options: { bundlePath?: string; rigsDir?: string } = {},
): Promise<{ server: ViewerServer; root: string; distDir: string }> {
  const root = await mkdtemp(join(tmpdir(), 'pxs-viewer-rigs-'));
  const distDir = await makeDist(root);
  let server: ViewerServer | undefined;
  t.after(async () => {
    await server?.close();
    await rm(root, { recursive: true, force: true });
  });
  server = await createViewerServer({ distDir, port: 0, ...options });
  return { server, root, distDir };
}

function rawRequest(
  port: number,
  path: string,
  options: { method?: string; headers?: Record<string, string> } = {},
): Promise<RawResponse> {
  return new Promise((resolve, reject) => {
    const request = httpRequest({
      host: '127.0.0.1',
      port,
      path,
      method: options.method ?? 'GET',
      headers: options.headers,
    }, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk: string) => { body += chunk; });
      response.on('end', () => resolve({ status: response.statusCode ?? 0, headers: response.headers, body }));
    });
    request.on('error', reject);
    request.end();
  });
}

async function fetchManifest(port: number): Promise<ManifestRig[]> {
  const response = await rawRequest(port, '/api/rigs');
  assert.equal(response.status, 200);
  assert.equal(response.headers['content-type'], 'application/json; charset=utf-8');
  const body = JSON.parse(response.body) as { schemaVersion: string; rigs: ManifestRig[] };
  assert.equal(body.schemaVersion, 'pxs-rigs-manifest/1');
  return body.rigs;
}

test('GET /api/rigs merges user rigs first with one default and collision-safe IDs followed by 8 built-ins', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-rigs-merge-'));
  const distDir = await makeDist(root);
  const bundlePath = join(root, 'primary.pxsrig');
  const rigsDir = join(root, 'rigs');
  await mkdir(join(rigsDir, 'sub', 'deeper'), { recursive: true });
  await writeFile(bundlePath, JSON.stringify(makeRig('side_chibi_64_mvp', { label: 'My Primary' })), 'utf8');
  await writeFile(join(rigsDir, 'rig.json'), JSON.stringify(makeRig('alpha_user')), 'utf8');
  await writeFile(join(rigsDir, 'zeta.rig.json'), JSON.stringify(makeRig('beta_user')), 'utf8');
  await writeFile(join(rigsDir, 'sub', 'gamma.pxsrig'), JSON.stringify(makeRig('side_chibi_64_mvp')), 'utf8');
  await writeFile(join(rigsDir, 'sub', 'deeper', 'delta.rig.json'), JSON.stringify(makeRig('too_deep_user')), 'utf8');
  await writeFile(join(rigsDir, 'ignored.json'), JSON.stringify(makeRig('ignored_user')), 'utf8');
  await writeFile(join(rigsDir, 'broken.pxsrig'), JSON.stringify({ schemaVersion: 'other/1', id: 'bad_schema_user' }), 'utf8');

  const server = await createViewerServer({ distDir, port: 0, bundlePath, rigsDir });
  t.after(async () => {
    await server.close();
    await rm(root, { recursive: true, force: true });
  });

  const rigs = await fetchManifest(server.port);
  const userRigs = rigs.slice(0, -8);
  assert.equal(userRigs.length, 4, 'bundle + 3 valid rigs from root and one-level subdirs');
  assert.deepEqual(userRigs.map((rig) => rig.label), ['My Primary', 'alpha_user', 'side_chibi_64_mvp', 'beta_user']);
  assert.equal(userRigs[0]!.default, true, 'primary user rig is default');
  assert.equal(rigs.filter((rig) => rig.default === true).length, 1, 'exactly one default across merged manifest');
  assert.equal(new Set(rigs.map((rig) => rig.id)).size, rigs.length, 'all manifest IDs unique');
  assert.deepEqual(userRigs[0]!.id, 'side_chibi_64_mvp_user', 'collision with built-in ID gets a safe unique ID');
  assert.deepEqual(rigs.slice(-8).map((rig) => rig.id), BUILTIN_IDS, '8 built-ins keep canonical IDs at the end');
  assert.equal(userRigs.some((rig) => rig.id === 'too_deep_user' || rig.id === 'ignored_user' || rig.id === 'bad_schema_user'), false);

  for (const entry of userRigs) {
    const detail = await rawRequest(server.port, new URL(entry.data, `http://127.0.0.1:${server.port}`).pathname);
    assert.equal(detail.status, 200, entry.data);
    assert.equal(detail.headers['content-type'], 'application/json; charset=utf-8');
    assert.equal(JSON.parse(detail.body).schemaVersion, 'pxs-rig-character/1');
  }
  const primaryDetail = JSON.parse((await rawRequest(server.port, userRigs[0]!.data)).body) as Record<string, unknown>;
  assert.equal(primaryDetail.label, 'My Primary');
});

test('GET /api/rigs caps collision suffixes so 64-char rig ids stay client-valid', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-rigs-long-'));
  const distDir = await makeDist(root);
  const bundlePath = join(root, 'primary.pxsrig');
  const rigsDir = join(root, 'rigs');
  const longId = 'a'.repeat(64);
  await mkdir(rigsDir, { recursive: true });
  await writeFile(bundlePath, JSON.stringify(makeRig(longId, { label: 'Primary long' })), 'utf8');
  await writeFile(join(rigsDir, 'rig.json'), JSON.stringify(makeRig(longId, { label: 'First long' })), 'utf8');
  await writeFile(join(rigsDir, 'z.rig.json'), JSON.stringify(makeRig(longId, { label: 'Second long' })), 'utf8');

  const server = await createViewerServer({ distDir, port: 0, bundlePath, rigsDir });
  t.after(async () => {
    await server.close();
    await rm(root, { recursive: true, force: true });
  });

  const rigs = await fetchManifest(server.port);
  const userRigs = rigs.slice(0, -8);
  assert.equal(userRigs.length, 3, 'primary plus two colliding directory rigs');
  assert.equal(new Set(rigs.map((rig) => rig.id)).size, rigs.length, 'all manifest IDs unique');
  for (const rig of rigs) {
    assert.match(rig.id, /^[a-z0-9_]{1,64}$/, `manifest id satisfies the client rule: ${rig.id}`);
    assert.ok(rig.id.length <= 64, `manifest id stays within 64 chars: ${rig.id}`);
  }
  assert.equal(userRigs[0]!.id, longId, 'primary rig keeps its original 64-char id');
  for (const entry of userRigs) {
    const detail = await rawRequest(server.port, new URL(entry.data, `http://127.0.0.1:${server.port}`).pathname);
    assert.equal(detail.status, 200, entry.data);
  }
});

test('directory-only mode marks first directory rig as default and no-dir mode serves built-in manifest', async (t) => {
  const { server, root } = await startServer(t);
  const plain = await fetchManifest(server.port);
  assert.deepEqual(plain.map((rig) => rig.id), BUILTIN_IDS);
  assert.equal(plain[0]!.default, true);

  const rigsDir = join(root, 'only-dir');
  await mkdir(rigsDir, { recursive: true });
  await writeFile(join(rigsDir, 'a.rig.json'), JSON.stringify(makeRig('first_dir_rig')), 'utf8');
  await writeFile(join(rigsDir, 'rig.json'), JSON.stringify(makeRig('root_rig_json')), 'utf8');
  await server.close();
  const dirServer = await createViewerServer({ distDir: join(root, 'dist'), port: 0, rigsDir });
  t.after(() => dirServer.close());
  const merged = await fetchManifest(dirServer.port);
  assert.equal(merged.length, 10);
  assert.deepEqual(merged.slice(0, 2).map((rig) => rig.id), ['root_rig_json', 'first_dir_rig'], 'root rig.json preferred, primary first');
  assert.equal(merged[0]!.default, true);
});

test('GET /api/rigs/<id> enforces allowlist, traversal refusal and security guards', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-rigs-guard-'));
  await writeFile(join(root, 'secret.txt'), 'TOP SECRET RIG', 'utf8');
  const bundlePath = join(root, 'allowed.json');
  await writeFile(bundlePath, JSON.stringify(makeRig('allowed_rig')), 'utf8');
  const { server } = await startServer(t, { bundlePath });

  const ok = await rawRequest(server.port, '/api/rigs/allowed_rig');
  assert.equal(ok.status, 200);
  assert.equal(JSON.parse(ok.body).id, 'allowed_rig');

  const head = await rawRequest(server.port, '/api/rigs/allowed_rig', { method: 'HEAD' });
  assert.equal(head.status, 200);

  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
    const res = await rawRequest(server.port, '/api/rigs', { method });
    assert.equal(res.status, 405, `${method} /api/rigs`);
    const item = await rawRequest(server.port, '/api/rigs/allowed_rig', { method });
    assert.equal(item.status, 405, `${method} /api/rigs/<id>`);
  }

  for (const path of [
    '/api/rigs/not_registered',
    '/api/rigs/',
    '/api/rigs/allowed_rig/extra',
    '/api/rigs/..%2fsecret.txt',
    '/api/rigs/%2e%2e%2fsecret.txt',
    '/api/rigs/..%5csecret.txt',
    '/api/rigs/%252e%252e%252fsecret.txt',
    '/api/rigs/constructor',
    '/api/rigs/__proto__',
    '/api/rigs/../secret.txt',
  ]) {
    const res = await rawRequest(server.port, path);
    assert.equal(res.status, 404, path);
    assert.equal(res.body.includes('TOP SECRET RIG'), false, path);
  }

  const hostBad = await rawRequest(server.port, '/api/rigs', { headers: { host: 'evil.example' } });
  assert.equal(hostBad.status, 403);
  assert.match(hostBad.body, /VIEWER_HOST/);
  const originBad = await rawRequest(server.port, '/api/rigs/allowed_rig', { headers: { origin: 'https://evil.example' } });
  assert.equal(originBad.status, 403);
  assert.match(originBad.body, /VIEWER_ORIGIN/);
  const crossSite = await rawRequest(server.port, '/api/rigs', { headers: { 'sec-fetch-site': 'cross-site' } });
  assert.equal(crossSite.status, 403);
  assert.match(crossSite.body, /VIEWER_ORIGIN/);

  const gate = isAllowedRequest({ method: 'GET', url: '/api/rigs', headers: { host: `127.0.0.1:${server.port}` } }, { port: server.port });
  assert.deepEqual(gate, { ok: true, route: 'api-rigs' });
});

test('GET /api/rigs/<id> refuses schema mutation, non-JSON, symlink swap and >10 MiB payloads at read time', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-rigs-mutate-'));
  const outside = join(root, 'outside-secret.json');
  await writeFile(outside, JSON.stringify(makeRig('outside_secret')), 'utf8');
  const bundlePath = join(root, 'mutable.json');
  await writeFile(bundlePath, JSON.stringify(makeRig('mutable_rig')), 'utf8');
  const { server } = await startServer(t, { bundlePath });

  await writeFile(bundlePath, JSON.stringify({ schemaVersion: 'pxs-rig-character/0', id: 'mutable_rig' }), 'utf8');
  const badSchema = await rawRequest(server.port, '/api/rigs/mutable_rig');
  assert.equal(badSchema.status, 400);
  assert.match(badSchema.body, /VIEWER_RIG_INVALID/);

  await writeFile(bundlePath, '{broken json', 'utf8');
  const badJson = await rawRequest(server.port, '/api/rigs/mutable_rig');
  assert.equal(badJson.status, 400);
  assert.match(badJson.body, /VIEWER_RIG_INVALID/);

  await unlink(bundlePath);
  await symlink(outside, bundlePath);
  const linkSwap = await rawRequest(server.port, '/api/rigs/mutable_rig');
  assert.equal(linkSwap.status, 403);
  assert.match(linkSwap.body, /VIEWER_RIG_PATH_INVALID/);
  assert.equal(linkSwap.body.includes('outside_secret'), false);

  await unlink(bundlePath);
  const oversized = JSON.stringify(makeRig('mutable_rig', { padding: 'x'.repeat(10 * 1024 * 1024) }));
  await writeFile(bundlePath, oversized, 'utf8');
  assert.ok(Buffer.byteLength(oversized) > 10 * 1024 * 1024);
  const tooLarge = await rawRequest(server.port, '/api/rigs/mutable_rig');
  assert.equal(tooLarge.status, 413);
  assert.match(tooLarge.body, /VIEWER_RIG_TOO_LARGE/);
  assert.equal(tooLarge.body.includes('xxxxxxxx'), false, 'oversized payload is never echoed');
});

test('bundlePath validation fails fast before listen while rigsDir symlinks are not followed', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-rigs-symlink-'));
  const distDir = await makeDist(root);
  const rigsDir = join(root, 'rigs');
  const outsideDir = join(root, 'outside');
  await mkdir(rigsDir, { recursive: true });
  await mkdir(outsideDir, { recursive: true });
  t.after(() => rm(root, { recursive: true, force: true }));

  const badBundle = join(root, 'bad-bundle.json');
  await writeFile(badBundle, JSON.stringify({ schemaVersion: 'nope/1', id: 'nope' }), 'utf8');
  await assert.rejects(() => createViewerServer({ distDir, port: 0, bundlePath: badBundle }), { code: 'VIEWER_RIG_INVALID' });
  await assert.rejects(() => createViewerServer({ distDir, port: 0, bundlePath: join(root, 'missing.json') }), { code: 'VIEWER_RIG_PATH_INVALID' });

  await writeFile(join(outsideDir, 'rig.json'), JSON.stringify(makeRig('outside_dir_rig')), 'utf8');
  await symlink(outsideDir, join(rigsDir, 'linked-sub'));
  await symlink(join(outsideDir, 'rig.json'), join(rigsDir, 'linked-file.rig.json'));
  const server = await createViewerServer({ distDir, port: 0, rigsDir });
  t.after(() => server.close());
  const rigs = await fetchManifest(server.port);
  assert.deepEqual(rigs.map((rig) => rig.id), BUILTIN_IDS, 'symlink files and symlink directories under rigsDir are ignored');
});

