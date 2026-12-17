import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { request as httpRequest } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { createViewerServer, isAllowedRequest, type ViewerServer } from '../src/index.ts';

const VENDORS = ['protocol', 'pixel', 'runtime', 'render-canvas2d'] as const;
const context = { port: 4173 };

function request(
  method = 'GET',
  url = '/',
  headers: Record<string, string | undefined> = { host: '127.0.0.1:4173' },
) {
  return { method, url, headers };
}

test('Host allowlist rejects foreign hosts for every static route', () => {
  assert.deepEqual(isAllowedRequest(request('GET', '/', { host: 'evil.example' }), context), {
    ok: false,
    status: 403,
    code: 'VIEWER_HOST',
  });
  assert.deepEqual(isAllowedRequest(request('GET', '/assets/app.js', { host: '127.0.0.1:9999' }), context), {
    ok: false,
    status: 403,
    code: 'VIEWER_HOST',
  });
});

test('Origin and Sec-Fetch-Site checks reject cross-site browser requests', () => {
  assert.deepEqual(isAllowedRequest(request('GET', '/', {
    host: '127.0.0.1:4173',
    'sec-fetch-site': 'cross-site',
  }), context), { ok: false, status: 403, code: 'VIEWER_ORIGIN' });
  assert.deepEqual(isAllowedRequest(request('GET', '/', {
    host: '127.0.0.1:4173',
    origin: 'https://evil.example',
  }), context), { ok: false, status: 403, code: 'VIEWER_ORIGIN' });
});

test('same-origin, localhost and absent Origin requests are allowed', () => {
  assert.deepEqual(isAllowedRequest(request(), context), { ok: true, route: 'static' });
  assert.deepEqual(isAllowedRequest(request('GET', '/assets/app.js', {
    host: 'localhost:4173',
    origin: 'http://localhost:4173',
    'sec-fetch-site': 'same-origin',
  }), context), { ok: true, route: 'static' });
});

test('only root, assets, favicon and the four vendor routes are known', () => {
  for (const url of [
    '/',
    '/assets/app.js',
    '/assets/nested/styles.css',
    '/vendor/protocol/src/index.js',
    '/vendor/pixel/src/index.js',
    '/vendor/runtime/src/index.js',
    '/vendor/render-canvas2d/src/index.js',
  ]) {
    assert.deepEqual(isAllowedRequest(request('GET', url), context), { ok: true, route: 'static' }, url);
    assert.deepEqual(isAllowedRequest(request('HEAD', url), context), { ok: true, route: 'static' }, url);
  }
  assert.deepEqual(isAllowedRequest(request('GET', '/favicon.ico'), context), { ok: true, route: 'favicon' });
  assert.deepEqual(isAllowedRequest(request('HEAD', '/favicon.ico'), context), { ok: true, route: 'favicon' });
});

test('/api routes, unknown paths and unknown vendors return 404 for every method', () => {
  for (const url of [
    '/api/state',
    '/api/events?sinceRevision=1',
    '/api/',
    '/missing',
    '/assets',
    '/vendor/runtime',
    '/vendor/workspace/src/index.js',
    '/vendor/other/src/index.js',
  ]) {
    for (const method of ['GET', 'HEAD', 'POST']) {
      assert.deepEqual(isAllowedRequest(request(method, url), context), {
        ok: false,
        status: 404,
        code: 'VIEWER_NOT_FOUND',
      }, `${method} ${url}`);
    }
  }
});

test('encoded traversal and backslash paths are rejected as not found', () => {
  for (const url of [
    '/assets/%2e%2e/package.json',
    '/assets/%2E%2E/%2E%2E/package.json',
    '/vendor/runtime/%2e%2e/%2e%2e/package.json',
    '/assets/..%5cpackage.json',
    '/assets/app%00.js',
  ]) {
    assert.deepEqual(isAllowedRequest(request('GET', url), context), {
      ok: false,
      status: 404,
      code: 'VIEWER_NOT_FOUND',
    }, url);
  }
});

test('static routes allow GET and HEAD only', () => {
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
    for (const url of ['/assets/app.js', '/favicon.ico']) {
      assert.deepEqual(isAllowedRequest(request(method, url), context), {
        ok: false,
        status: 405,
        code: 'VIEWER_METHOD',
      }, `${method} ${url}`);
    }
  }
});

test('gate results carry no token or API state', () => {
  const allowed = isAllowedRequest(request(), context);
  assert.deepEqual(Object.keys(allowed).sort(), ['ok', 'route']);
  assert.equal(JSON.stringify(allowed).includes('token'), false);
});

function rawRequest(port: number, path: string, method = 'GET'): Promise<{ status: number; body: string }> {
  return new Promise((resolveRequest, rejectRequest) => {
    const req = httpRequest({ host: '127.0.0.1', port, path, method }, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk: string) => { body += chunk; });
      response.on('end', () => resolveRequest({ status: response.statusCode ?? 0, body }));
    });
    req.on('error', rejectRequest);
    req.end();
  });
}

test('copied static distribution layout serves index, assets and vendor without /api', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-viewer-dist-layout-'));
  const distDir = join(root, 'dist');
  let server: ViewerServer | undefined;
  t.after(async () => {
    await server?.close();
    await rm(root, { recursive: true, force: true });
  });
  await mkdir(join(distDir, 'assets'), { recursive: true });
  await writeFile(join(distDir, 'index.html'), '<title>Character viewer</title>\n', 'utf8');
  await writeFile(join(distDir, 'assets/app.js'), 'export const app = true;\n', 'utf8');
  for (const vendor of VENDORS) {
    await mkdir(join(distDir, 'vendor', vendor, 'src'), { recursive: true });
    await writeFile(join(distDir, 'vendor', vendor, 'src/index.js'), `export const vendor = '${vendor}';\n`, 'utf8');
  }
  server = await createViewerServer({ distDir, port: 0 });

  const index = await rawRequest(server.port, '/');
  assert.equal(index.status, 200);
  assert.equal(index.body, '<title>Character viewer</title>\n');
  const app = await rawRequest(server.port, '/assets/app.js');
  assert.equal(app.status, 200);
  assert.equal(app.body, 'export const app = true;\n');
  const favicon = await rawRequest(server.port, '/favicon.ico');
  assert.equal(favicon.status, 204);
  assert.equal(favicon.body, '');
  const faviconHead = await rawRequest(server.port, '/favicon.ico', 'HEAD');
  assert.equal(faviconHead.status, 204);
  assert.equal(faviconHead.body, '');
  for (const vendor of VENDORS) {
    const response = await rawRequest(server.port, `/vendor/${vendor}/src/index.js`);
    assert.equal(response.status, 200, vendor);
    assert.equal(response.body, `export const vendor = '${vendor}';\n`);
  }
  for (const path of ['/api/state', '/api/events', '/assets/../index.html', '/vendor/runtime/../../secret.txt']) {
    const response = await rawRequest(server.port, path);
    assert.equal(response.status, 404, path);
  }
});
