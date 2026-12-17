import assert from 'node:assert/strict';
import test from 'node:test';

import { isAllowedRequest } from '../src/index.ts';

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
  assert.deepEqual(isAllowedRequest(request('GET', '/assets/app.js', { host: `127.0.0.1:9999` }), context), {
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

test('only root, assets and the four vendor routes are known', () => {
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
    assert.deepEqual(isAllowedRequest(request(method, '/assets/app.js'), context), {
      ok: false,
      status: 405,
      code: 'VIEWER_METHOD',
    }, method);
  }
});

test('gate results carry no token or API state', () => {
  const allowed = isAllowedRequest(request(), context);
  assert.deepEqual(Object.keys(allowed).sort(), ['ok', 'route']);
  assert.equal(JSON.stringify(allowed).includes('token'), false);
});
