import assert from 'node:assert/strict';
import test from 'node:test';

import { isAllowedRequest } from '../src/index.ts';

const context = { port: 4173, token: 'session-token' };

function request(
  method = 'GET',
  url = '/',
  headers: Record<string, string | undefined> = { host: '127.0.0.1:4173' },
) {
  return { method, url, headers };
}

test('Host allowlist rejects a foreign host before token checks', () => {
  assert.deepEqual(isAllowedRequest(request('GET', '/api/state', { host: 'evil.example' }), context), {
    ok: false,
    status: 403,
    code: 'VIEWER_HOST',
  });
  assert.deepEqual(isAllowedRequest(request('GET', '/api/state', { host: '127.0.0.1:4173' }), context), {
    ok: false,
    status: 401,
    code: 'VIEWER_TOKEN',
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

test('same-origin and absent Origin requests are allowed', () => {
  assert.deepEqual(isAllowedRequest(request(), context), { ok: true, route: 'static' });
  assert.deepEqual(isAllowedRequest(request('GET', '/api/state', {
    host: 'localhost:4173',
    origin: 'http://localhost:4173',
    'sec-fetch-site': 'same-origin',
    authorization: 'Bearer session-token',
  }), context), { ok: true, route: 'api' });
});

test('API routes require the per-session bearer token', () => {
  assert.deepEqual(isAllowedRequest(request('GET', '/api/state'), context), {
    ok: false,
    status: 401,
    code: 'VIEWER_TOKEN',
  });
  assert.deepEqual(isAllowedRequest(request('GET', '/api/events?sinceRevision=1', {
    host: '127.0.0.1:4173',
    authorization: 'Bearer wrong-token',
  }), context), { ok: false, status: 401, code: 'VIEWER_TOKEN' });
  assert.deepEqual(isAllowedRequest(request('GET', '/api/events?sinceRevision=1', {
    host: '127.0.0.1:4173',
    authorization: 'Bearer session-token',
  }), context), { ok: true, route: 'api' });
});

test('route and method gates run in contract order', () => {
  assert.deepEqual(isAllowedRequest(request('POST', '/missing'), context), {
    ok: false,
    status: 404,
    code: 'VIEWER_NOT_FOUND',
  });
  assert.deepEqual(isAllowedRequest(request('POST', '/api/state', {
    host: '127.0.0.1:4173',
    authorization: 'Bearer session-token',
  }), context), { ok: false, status: 405, code: 'VIEWER_METHOD' });
  assert.deepEqual(isAllowedRequest(request('HEAD', '/api/state', {
    host: '127.0.0.1:4173',
    authorization: 'Bearer session-token',
  }), context), { ok: false, status: 405, code: 'VIEWER_METHOD' });
  assert.deepEqual(isAllowedRequest(request('HEAD', '/'), context), { ok: true, route: 'static' });
});

test('static routes need no token', () => {
  for (const url of ['/', '/assets/app.js', '/vendor/runtime/src/index.js']) {
    assert.deepEqual(isAllowedRequest(request('GET', url), context), { ok: true, route: 'static' });
  }
});
