import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { request as httpRequest, Server, type IncomingHttpHeaders } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext, mock } from 'node:test';
import { fileURLToPath } from 'node:url';

import { createViewerServer, type ViewerServer } from '../src/index.ts';

const VENDORS = ['runtime', 'render-canvas2d'] as const;
const RETIRED_VENDORS = ['protocol', 'pixel'] as const;

interface RawResponse {
  status: number;
  headers: IncomingHttpHeaders;
  body: string;
}

async function makeServer(
  t: TestContext,
  options: { host?: '127.0.0.1' } = {},
): Promise<{ server: ViewerServer; distDir: string; root: string }> {
  const root = await mkdtemp(join(tmpdir(), 'pxs-viewer-server-'));
  const distDir = join(root, 'dist');
  let server: ViewerServer | undefined;
  t.after(async () => {
    await server?.close();
    await rm(root, { recursive: true, force: true });
  });
  await writeFile(join(root, 'secret.txt'), 'TOP SECRET', 'utf8');
  for (const vendor of [...VENDORS, ...RETIRED_VENDORS]) {
    await mkdir(join(distDir, vendor, 'src'), { recursive: true });
    await writeFile(join(distDir, vendor, 'src/index.js'), `export const vendor = '${vendor}';\n`, 'utf8');
  }
  server = await createViewerServer({ ...options, distDir, port: 0 });
  return { server, distDir, root };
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

test('returns only url, port and close and binds loopback', async (t) => {
  const listen = mock.method(Server.prototype, 'listen');
  t.after(() => mock.restoreAll());
  const { server } = await makeServer(t);
  assert.equal(listen.mock.calls[0]?.arguments[1], '127.0.0.1');
  assert.deepEqual(Object.keys(server).sort(), ['close', 'port', 'url']);
  assert.equal(server.url, `http://127.0.0.1:${server.port}/`);
  assert.equal(new URL(server.url).hostname, '127.0.0.1');
  assert.equal(JSON.stringify(server).includes('token'), false);
});

test('binds 127.0.0.1 for every accepted option set', async (t) => {
  const listen = mock.method(Server.prototype, 'listen');
  t.after(() => mock.restoreAll());
  const { distDir } = await makeServer(t);
  const server = await createViewerServer({ host: '127.0.0.1', distDir, port: 0 });
  try {
    for (const call of listen.mock.calls) assert.equal(call.arguments[1], '127.0.0.1');
    assert.equal(new URL(server.url).hostname, '127.0.0.1');
  } finally {
    await server.close();
  }
});

test('GET and HEAD serve root, assets and only runtime/render-canvas2d vendor subtrees over loopback', async (t) => {
  const { server } = await makeServer(t);
  const port = server.port;
  const indexHtml = await readFile(fileURLToPath(new URL('../assets/index.html', import.meta.url)), 'utf8');
  const appJs = await readFile(fileURLToPath(new URL('../assets/app.js', import.meta.url)), 'utf8');

  const page = await rawRequest(port, '/');
  assert.equal(page.status, 200);
  assert.equal(page.headers['cache-control'], 'no-store');
  assert.equal(page.headers['access-control-allow-origin'], undefined);
  assert.equal(page.headers['content-type'], 'text/html; charset=utf-8');
  assert.equal(page.body, indexHtml);

  const head = await rawRequest(port, '/', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(head.body, '');
  assert.equal(head.headers['content-length'], String(Buffer.byteLength(indexHtml)));

  const favicon = await rawRequest(port, '/favicon.ico');
  assert.equal(favicon.status, 204);
  assert.equal(favicon.body, '');
  const faviconHead = await rawRequest(port, '/favicon.ico', { method: 'HEAD' });
  assert.equal(faviconHead.status, 204);
  assert.equal(faviconHead.body, '');

  const asset = await rawRequest(port, '/assets/app.js');
  assert.equal(asset.status, 200);
  assert.equal(asset.headers['content-type'], 'text/javascript; charset=utf-8');
  assert.equal(asset.body, appJs);

  for (const vendor of VENDORS) {
    const response = await rawRequest(port, `/vendor/${vendor}/src/index.js`);
    assert.equal(response.status, 200, vendor);
    assert.equal(response.body, `export const vendor = '${vendor}';\n`);
  }

  for (const retired of RETIRED_VENDORS) {
    for (const method of ['GET', 'HEAD'] as const) {
      const response = await rawRequest(port, `/vendor/${retired}/src/index.js`, { method });
      assert.equal(response.status, 404, `${method} /vendor/${retired}/src/index.js`);
    }
  }

  for (const missing of [
    '/assets/missing.js',
    '/vendor/runtime',
    '/vendor/workspace/src/index.js',
    '/missing',
  ]) {
    const response = await rawRequest(port, missing);
    assert.equal(response.status, 404, missing);
  }
});

test('serves the viewer stylesheet and shell references both assets', async (t) => {
  const { server } = await makeServer(t);
  const stylesCss = await readFile(fileURLToPath(new URL('../assets/styles.css', import.meta.url)), 'utf8');
  const [page, stylesAsset] = await Promise.all([
    rawRequest(server.port, '/'),
    rawRequest(server.port, '/assets/styles.css'),
  ]);
  assert.equal(page.status, 200);
  assert.equal(stylesAsset.status, 200);
  assert.equal(stylesAsset.headers['content-type'], 'text/css; charset=utf-8');
  assert.equal(stylesAsset.body, stylesCss);
  assert.ok(page.body.includes('./assets/styles.css'));
  assert.ok(page.body.includes('./assets/app.js'));
});

test('serves the rigs manifest and bundle assets from /assets', async (t) => {
  const { server } = await makeServer(t);
  const manifest = await readFile(fileURLToPath(new URL('../assets/rigs-manifest.json', import.meta.url)), 'utf8');
  const manifestResponse = await rawRequest(server.port, '/assets/rigs-manifest.json');
  assert.equal(manifestResponse.status, 200);
  assert.equal(manifestResponse.headers['content-type'], 'application/json; charset=utf-8');
  assert.equal(manifestResponse.body, manifest);
  const bundleResponse = await rawRequest(server.port, '/assets/mvp-data.json');
  assert.equal(bundleResponse.status, 200);
  assert.equal(bundleResponse.headers['content-type'], 'application/json; charset=utf-8');
  assert.ok(JSON.parse(bundleResponse.body).actions);
});

test('serves .pxsrig rig bundles from /assets as application/json', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-viewer-pxsrig-'));
  const distDir = join(root, 'dist');
  let server: ViewerServer | undefined;
  t.after(async () => {
    await server?.close();
    await rm(root, { recursive: true, force: true });
  });
  await mkdir(join(distDir, 'vendor', 'runtime', 'src'), { recursive: true });
  await writeFile(join(distDir, 'vendor', 'runtime', 'src', 'index.js'), 'export {};\n', 'utf8');
  await mkdir(join(distDir, 'assets'), { recursive: true });
  await writeFile(join(distDir, 'index.html'), '<!doctype html>\n', 'utf8');
  const bundle = '{"schemaVersion":"pxs-rig-character/1"}';
  await writeFile(join(distDir, 'assets', 'user.pxsrig'), bundle, 'utf8');
  server = await createViewerServer({ distDir, port: 0 });
  const response = await rawRequest(server.port, '/assets/user.pxsrig');
  assert.equal(response.status, 200);
  assert.equal(response.headers['content-type'], 'application/json; charset=utf-8');
  assert.equal(response.body, bundle);
});

test('GET and HEAD are the only served methods', async (t) => {
  const { server } = await makeServer(t);
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
    for (const path of ['/', '/assets/app.js', '/vendor/runtime/src/index.js', '/favicon.ico']) {
      const response = await rawRequest(server.port, path, { method });
      assert.equal(response.status, 405, `${method} ${path}`);
      assert.match(response.body, /VIEWER_METHOD/);
    }
  }
});

test('api/slots allows only GET and PUT', async (t) => {
  const { server } = await makeServer(t);
  for (const method of ['POST', 'PATCH', 'DELETE', 'OPTIONS']) {
    const response = await rawRequest(server.port, '/api/slots', { method });
    assert.equal(response.status, 405, `${method} /api/slots`);
    assert.match(response.body, /VIEWER_METHOD/);
  }
});

test('api routes and unknown paths return 404 without credentials', async (t) => {
  const { server } = await makeServer(t);
  for (const path of ['/api/state', '/api/events?sinceRevision=0', '/api/anything', '/unknown']) {
    for (const method of ['GET', 'HEAD', 'POST']) {
      const response = await rawRequest(server.port, path, {
        method,
        headers: { authorization: 'Bearer any-token' },
      });
      assert.equal(response.status, 404, `${method} ${path}`);
    }
  }
});

test('encoded traversal never escapes the static bases', async (t) => {
  const { server } = await makeServer(t);
  for (const path of [
    '/assets/%2e%2e/%2e%2e/secret.txt',
    '/assets/..%5c..%5csecret.txt',
    '/vendor/runtime/%2e%2e/%2e%2e/%2e%2e/secret.txt',
    '/vendor/runtime/src/..%2f..%2f..%2fsecret.txt',
  ]) {
    const response = await rawRequest(server.port, path);
    assert.equal(response.status, 404, path);
    assert.equal(response.body.includes('TOP SECRET'), false, path);
  }
});

test('server enforces Host, Origin and Sec-Fetch-Site protections', async (t) => {
  const { server } = await makeServer(t);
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
  const root = await mkdtemp(join(tmpdir(), 'pxs-viewer-invalid-options-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const emptyDist = join(root, 'empty');
  const validDist = join(root, 'dist');
  await mkdir(emptyDist, { recursive: true });
  await mkdir(join(validDist, 'runtime/src'), { recursive: true });
  await writeFile(join(validDist, 'runtime/src/index.js'), 'export {};\n', 'utf8');
  await assert.rejects(() => createViewerServer({ distDir: emptyDist, port: 0 }), { code: 'VIEWER_DIST_MISSING' });
  await assert.rejects(
    () => createViewerServer({ host: '0.0.0.0' as '127.0.0.1', distDir: validDist, port: 0 }),
    { code: 'VIEWER_HOST_INVALID' },
  );
  assert.equal(listen.mock.callCount(), 0);
});

test('close is idempotent and stops accepting connections', async (t) => {
  const { server } = await makeServer(t);
  const port = server.port;
  await server.close();
  await server.close();
  await assert.rejects(() => rawRequest(port, '/'));
});
