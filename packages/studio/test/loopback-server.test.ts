import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, symlink, unlink, writeFile } from 'node:fs/promises';
import { request as httpRequest, Server, type IncomingHttpHeaders } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext, mock } from 'node:test';

import { createStudioServer, isAllowedRequest, type StudioServer } from '../src/index.ts';

const BUILTIN_IDS = [
  'side_chibi_64_mvp',
  'cozy_48_pilot',
  'studio_64_pilot',
  'cozy_48_iso8',
  'studio_64_iso8',
  'chibi_32_iso8',
  'heroic_128_pilot',
  'heroic_256_pilot',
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
    await writeFile(join(distDir, vendor, 'src/index.js'), `export const vendor = '${vendor}';\n`, 'utf8');
  }
  return distDir;
}

async function startServer(
  t: TestContext,
  options: { host?: '127.0.0.1'; bundlePath?: string; rigsDir?: string; slotsFile?: string } = {},
): Promise<{ server: StudioServer; distDir: string; root: string }> {
  const root = await mkdtemp(join(tmpdir(), 'pxs-studio-loopback-'));
  const distDir = await makeDist(root);
  let server: StudioServer | undefined;
  t.after(async () => {
    await server?.close();
    await rm(root, { recursive: true, force: true });
  });
  server = await createStudioServer({ ...options, distDir, port: 0 });
  return { server, distDir, root };
}

function rawRequest(
  port: number,
  path: string,
  options: { method?: string; headers?: Record<string, string>; body?: string } = {},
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
    if (options.body !== undefined) request.write(options.body);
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

test('returns only url, port and close and binds loopback 127.0.0.1', async (t) => {
  const listen = mock.method(Server.prototype, 'listen');
  t.after(() => mock.restoreAll());
  const { server } = await startServer(t);
  assert.equal(listen.mock.calls[0]?.arguments[1], '127.0.0.1');
  assert.deepEqual(Object.keys(server).sort(), ['close', 'port', 'url']);
  assert.equal(server.url, `http://127.0.0.1:${server.port}/`);
  assert.equal(new URL(server.url).hostname, '127.0.0.1');
  assert.equal(JSON.stringify(server).includes('token'), false);
});

test('GET and HEAD serve unified cli-studio.html with zero external URLs and 204 favicon', async (t) => {
  const { server } = await startServer(t);
  const page = await rawRequest(server.port, '/');
  assert.equal(page.status, 200);
  assert.equal(page.headers['cache-control'], 'no-store');
  assert.equal(page.headers['x-content-type-options'], 'nosniff');
  assert.equal(page.headers['access-control-allow-origin'], undefined);
  assert.equal(page.headers['content-type'], 'text/html; charset=utf-8');
  assert.equal(/https?:\/\//i.test(page.body), false, 'cli-studio.html must have zero external http(s) URLs');
  assert.ok(page.body.includes('PXSStudioUI'));
  assert.ok(page.body.includes('rig-switcher-btn'));
  assert.ok(page.body.includes('drop-overlay'));
  assert.ok(page.body.includes('/api/slots?rig='), 'cli-studio.html must probe /api/slots?rig=');

  const head = await rawRequest(server.port, '/', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(head.body, '');
  assert.equal(head.headers['content-length'], String(Buffer.byteLength(page.body, 'utf8')));

  const favicon = await rawRequest(server.port, '/favicon.ico');
  assert.equal(favicon.status, 204);
  assert.equal(favicon.body, '');
  const faviconHead = await rawRequest(server.port, '/favicon.ico', { method: 'HEAD' });
  assert.equal(faviconHead.status, 204);
  assert.equal(faviconHead.body, '');
});

test('serves all 9 built-in rigs via /api/rigs/<id> with application/json', async (t) => {
  const { server } = await startServer(t);
  const rigs = await fetchManifest(server.port);
  assert.deepEqual(rigs.map((r) => r.id), BUILTIN_IDS);
  assert.equal(rigs[0]!.default, true);
  for (const entry of rigs) {
    assert.equal(entry.data, `/api/rigs/${entry.id}`);
    const detail = await rawRequest(server.port, entry.data);
    assert.equal(detail.status, 200, entry.id);
    assert.equal(detail.headers['content-type'], 'application/json; charset=utf-8');
    const parsed = JSON.parse(detail.body) as { schemaVersion: string; id: string };
    assert.equal(parsed.schemaVersion, 'pxs-rig-character/1');
    assert.equal(parsed.id, entry.id);
  }
});

test('GET and HEAD are the only served methods on /, /favicon.ico and /api/rigs; /api/slots allows only GET/PUT', async (t) => {
  const { server } = await startServer(t);
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
    for (const path of ['/', '/favicon.ico', '/api/rigs', '/api/rigs/side_chibi_64_mvp']) {
      const response = await rawRequest(server.port, path, { method });
      assert.equal(response.status, 405, `${method} ${path}`);
      assert.match(response.body, /VIEWER_METHOD/);
    }
  }
  for (const method of ['POST', 'PATCH', 'DELETE', 'OPTIONS']) {
    const response = await rawRequest(server.port, '/api/slots', { method });
    assert.equal(response.status, 405, `${method} /api/slots`);
    assert.match(response.body, /VIEWER_METHOD/);
  }
});

test('legacy static/vendor/unknown paths and traversal return 404', async (t) => {
  const { server } = await startServer(t);
  for (const path of [
    '/assets/app.js',
    '/assets/%2e%2e/%2e%2e/secret.txt',
    '/vendor/runtime/src/index.js',
    '/api/state',
    '/api/anything',
    '/unknown',
  ]) {
    const response = await rawRequest(server.port, path);
    assert.equal(response.status, 404, path);
  }
});

test('server enforces Host, Origin and Sec-Fetch-Site protections', async (t) => {
  const { server } = await startServer(t);
  const origin = `127.0.0.1:${server.port}`;

  const foreignHost = await rawRequest(server.port, '/', { headers: { host: 'evil.example' } });
  assert.equal(foreignHost.status, 403);
  assert.match(foreignHost.body, /VIEWER_HOST/);

  const foreignOrigin = await rawRequest(server.port, '/', { headers: { host: origin, origin: 'https://evil.example' } });
  assert.equal(foreignOrigin.status, 403);
  assert.match(foreignOrigin.body, /VIEWER_ORIGIN/);

  const crossSite = await rawRequest(server.port, '/', { headers: { host: origin, 'sec-fetch-site': 'cross-site' } });
  assert.equal(crossSite.status, 403);
  assert.match(crossSite.body, /VIEWER_ORIGIN/);

  const localhost = await rawRequest(server.port, '/', {
    headers: { host: `localhost:${server.port}`, origin: `http://localhost:${server.port}`, 'sec-fetch-site': 'same-origin' },
  });
  assert.equal(localhost.status, 200);
});

test('missing dist and non-loopback host refuse before listening', async (t) => {
  const listen = mock.method(Server.prototype, 'listen');
  t.after(() => mock.restoreAll());
  const root = await mkdtemp(join(tmpdir(), 'pxs-studio-invalid-opts-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const emptyDist = join(root, 'empty');
  const validDist = await makeDist(root);
  await mkdir(emptyDist, { recursive: true });
  await assert.rejects(() => createStudioServer({ distDir: emptyDist, port: 0 }), { code: 'VIEWER_DIST_MISSING' });
  await assert.rejects(
    () => createStudioServer({ host: '0.0.0.0' as '127.0.0.1', distDir: validDist, port: 0 }),
    { code: 'VIEWER_HOST_INVALID' },
  );
  assert.equal(listen.mock.callCount(), 0);
});

test('GET /api/rigs merges user rigs first with collision-safe IDs followed by 9 built-ins', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-studio-merge-'));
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

  const server = await createStudioServer({ distDir, port: 0, bundlePath, rigsDir });
  t.after(async () => {
    await server.close();
    await rm(root, { recursive: true, force: true });
  });

  const rigs = await fetchManifest(server.port);
  const userRigs = rigs.slice(0, -9);
  assert.equal(userRigs.length, 4);
  assert.deepEqual(userRigs.map((r) => r.label), ['My Primary', 'alpha_user', 'side_chibi_64_mvp', 'beta_user']);
  assert.equal(userRigs[0]!.default, true);
  assert.equal(rigs.filter((r) => r.default === true).length, 1);
  assert.equal(new Set(rigs.map((r) => r.id)).size, rigs.length);
  assert.equal(userRigs[0]!.id, 'side_chibi_64_mvp_user');
  assert.deepEqual(rigs.slice(-9).map((r) => r.id), BUILTIN_IDS);

  for (const entry of userRigs) {
    const detail = await rawRequest(server.port, new URL(entry.data, `http://127.0.0.1:${server.port}`).pathname);
    assert.equal(detail.status, 200, entry.data);
    assert.equal(detail.headers['content-type'], 'application/json; charset=utf-8');
    assert.equal(JSON.parse(detail.body).schemaVersion, 'pxs-rig-character/1');
  }
});

test('GET /api/rigs/<id> enforces allowlist, traversal refusal, schema check, symlink swap and >10 MiB cap', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-studio-rig-sec-'));
  await writeFile(join(root, 'secret.txt'), 'TOP SECRET RIG', 'utf8');
  const outside = join(root, 'outside-secret.json');
  await writeFile(outside, JSON.stringify(makeRig('outside_secret')), 'utf8');
  const bundlePath = join(root, 'mutable.pxsrig');
  await writeFile(bundlePath, JSON.stringify(makeRig('mutable_rig')), 'utf8');
  const { server } = await startServer(t, { bundlePath });

  const ok = await rawRequest(server.port, '/api/rigs/mutable_rig');
  assert.equal(ok.status, 200);
  assert.equal(ok.headers['content-type'], 'application/json; charset=utf-8');
  assert.equal(JSON.parse(ok.body).id, 'mutable_rig');

  for (const path of [
    '/api/rigs/not_registered',
    '/api/rigs/',
    '/api/rigs/mutable_rig/extra',
    '/api/rigs/..%2fsecret.txt',
    '/api/rigs/%2e%2e%2fsecret.txt',
    '/api/rigs/..%5csecret.txt',
    '/api/rigs/constructor',
    '/api/rigs/__proto__',
    '/api/rigs/../secret.txt',
  ]) {
    const res = await rawRequest(server.port, path);
    assert.equal(res.status, 404, path);
    assert.equal(res.body.includes('TOP SECRET RIG'), false, path);
  }

  const gate = isAllowedRequest({ method: 'GET', url: '/api/rigs', headers: { host: `127.0.0.1:${server.port}` } }, { port: server.port });
  assert.deepEqual(gate, { ok: true, route: 'api-rigs' });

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

  await unlink(bundlePath);
  const oversized = JSON.stringify(makeRig('mutable_rig', { padding: 'x'.repeat(10 * 1024 * 1024) }));
  await writeFile(bundlePath, oversized, 'utf8');
  const tooLarge = await rawRequest(server.port, '/api/rigs/mutable_rig');
  assert.equal(tooLarge.status, 413);
  assert.match(tooLarge.body, /VIEWER_RIG_TOO_LARGE/);
});

test('rigsDir symlinks are ignored and /api/slots enforces read-only, size caps, and symlink refusal', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-studio-slots-sec-'));
  const distDir = await makeDist(root);
  const rigsDir = join(root, 'rigs');
  const outsideDir = join(root, 'outside');
  await mkdir(rigsDir, { recursive: true });
  await mkdir(outsideDir, { recursive: true });
  t.after(() => rm(root, { recursive: true, force: true }));

  await writeFile(join(outsideDir, 'rig.json'), JSON.stringify(makeRig('outside_dir_rig')), 'utf8');
  await symlink(outsideDir, join(rigsDir, 'linked-sub'));
  await symlink(join(outsideDir, 'rig.json'), join(rigsDir, 'linked-file.rig.json'));

  const readOnly = await createStudioServer({ distDir, port: 0, rigsDir });
  try {
    const rigs = await fetchManifest(readOnly.port);
    assert.deepEqual(rigs.map((r) => r.id), BUILTIN_IDS);
    const getRo = await rawRequest(readOnly.port, '/api/slots');
    assert.equal(getRo.status, 403);
    assert.match(getRo.body, /VIEWER_SLOTS_READ_ONLY/);
  } finally {
    await readOnly.close();
  }

  const realSlots = join(root, 'real-slots.json');
  await writeFile(realSlots, '{}', 'utf8');
  const linkSlots = join(root, 'link-slots.json');
  await symlink(realSlots, linkSlots);
  await assert.rejects(() => createStudioServer({ distDir, port: 0, slotsFile: linkSlots }), { code: 'VIEWER_SLOTS_PATH_INVALID' });

  const slotsFile = join(root, 'slots.json');
  const live = await createStudioServer({ distDir, port: 0, slotsFile });
  try {
    const payload = { schemaVersion: 'pxs-slot-overrides/1', slots: { weapon: { all: { offset: { x: 2, y: -1 } } } } };
    const saved = await rawRequest(live.port, '/api/slots?rig=side_chibi_64_mvp', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    assert.equal(saved.status, 200);
    assert.deepEqual(JSON.parse(saved.body), payload);
    const store = JSON.parse(await readFile(slotsFile, 'utf8')) as { schemaVersion: string; rigs: Record<string, unknown> };
    assert.equal(store.schemaVersion, 'pxs-slot-overrides-store/1');
    assert.deepEqual(store.rigs.side_chibi_64_mvp, payload);

    const tooBig = await rawRequest(live.port, '/api/slots', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, padding: 'x'.repeat(64 * 1024 + 16) }),
    });
    assert.equal(tooBig.status, 413);
    assert.match(tooBig.body, /VIEWER_SLOTS_TOO_LARGE/);
  } finally {
    await live.close();
  }
});

test('rig-scoped /api/slots probe stays 200 with saved overrides after PUT writes multi-rig store', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-studio-probe-'));
  const distDir = await makeDist(root);
  const slotsFile = join(root, 'slots.json');
  const server = await createStudioServer({ distDir, port: 0, slotsFile });
  t.after(async () => {
    await server.close();
    await rm(root, { recursive: true, force: true });
  });

  const initialProbe = await rawRequest(server.port, '/api/slots?rig=side_chibi_64_mvp');
  assert.equal(initialProbe.status, 200);
  assert.equal(initialProbe.headers['x-content-type-options'], 'nosniff');
  assert.deepEqual(JSON.parse(initialProbe.body), { schemaVersion: 'pxs-slot-overrides/1', slots: {} });

  const payload = {
    schemaVersion: 'pxs-slot-overrides/1',
    slots: { weapon_float: { all: { offset: { x: 4, y: -2 } } } },
  };
  const saved = await rawRequest(server.port, '/api/slots?rig=side_chibi_64_mvp', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  assert.equal(saved.status, 200);
  assert.deepEqual(JSON.parse(saved.body), payload);

  const reProbe = await rawRequest(server.port, '/api/slots?rig=side_chibi_64_mvp');
  assert.equal(reProbe.status, 200, 're-probing after first save must return 200, not 400');
  assert.deepEqual(JSON.parse(reProbe.body), payload);
});

test('close is idempotent and stops accepting connections', async (t) => {
  const { server } = await startServer(t);
  const port = server.port;
  await server.close();
  await server.close();
  await assert.rejects(() => rawRequest(port, '/'));
});
