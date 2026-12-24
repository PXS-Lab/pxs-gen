import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import * as runtime from '../src/index.ts';
import type { RigCharacterBundle, VfxBank } from '../src/index.ts';

type Loader<T> = (input: string | URL, init?: RequestInit, fetchImpl?: typeof fetch) => Promise<T>;
type FetchCall = { input: Parameters<typeof fetch>[0]; init: Parameters<typeof fetch>[1] };

const RIG_FIXTURE = JSON.parse(
  readFileSync(new URL('../../workspace/rigs/cozy_48_pilot/rig.json', import.meta.url), 'utf8'),
) as Record<string, unknown>;
const VFX_FIXTURE = JSON.parse(
  readFileSync(new URL('../../workspace/vfx/vfx-bank.json', import.meta.url), 'utf8'),
) as Record<string, unknown>;

function requireLoader<T>(name: 'loadRig' | 'loadVfxBank'): Loader<T> {
  const exported = (runtime as unknown as Record<string, unknown>)[name];
  assert.equal(typeof exported, 'function', `runtime barrel must export ${name}()`);
  return exported as Loader<T>;
}

function jsonResponse(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function stubFetch(respond: () => Response, calls: FetchCall[]): typeof fetch {
  return (async (input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
    calls.push({ input, init });
    return respond();
  }) as typeof fetch;
}

test('loadRig returns the validated bundle and forwards input, init, and injected fetch', async () => {
  const loadRig = requireLoader<RigCharacterBundle>('loadRig');
  const calls: FetchCall[] = [];
  const init = { headers: { 'x-pxs-test': 'rig' } };
  const fetchImpl = stubFetch(() => jsonResponse(RIG_FIXTURE), calls);

  const url = 'https://pxs.test/rigs/cozy_48_pilot/rig.json';
  const bundle = await loadRig(url, init, fetchImpl);
  assert.deepEqual(bundle, RIG_FIXTURE);
  assert.equal(calls.length, 1);
  assert.equal(String(calls[0]!.input), url);
  assert.deepEqual(calls[0]!.init, init);

  const urlInput = new URL('https://pxs.test/rigs/url-input.json');
  await loadRig(urlInput, undefined, fetchImpl);
  assert.equal(calls.length, 2);
  assert.equal(String(calls[1]!.input), urlInput.href);
});

test('loadVfxBank returns the validated bank and forwards input, init, and injected fetch', async () => {
  const loadVfxBank = requireLoader<VfxBank>('loadVfxBank');
  const calls: FetchCall[] = [];
  const init = { headers: { 'x-pxs-test': 'vfx' } };
  const fetchImpl = stubFetch(() => jsonResponse(VFX_FIXTURE), calls);

  const url = new URL('https://pxs.test/vfx/vfx-bank.json');
  const bank = await loadVfxBank(url, init, fetchImpl);
  assert.deepEqual(bank, VFX_FIXTURE);
  assert.equal(calls.length, 1);
  assert.equal(String(calls[0]!.input), url.href);
  assert.deepEqual(calls[0]!.init, init);
});

test('loadRig rejects non-2xx HTTP responses with status and URL', async () => {
  const loadRig = requireLoader<RigCharacterBundle>('loadRig');
  const url = 'https://pxs.test/rigs/missing.json';
  const fetchImpl = stubFetch(
    () => new Response('missing', { status: 404, statusText: 'Not Found' }),
    [],
  );
  await assert.rejects(
    loadRig(url, undefined, fetchImpl),
    (error: unknown) => error instanceof Error && /404/.test(error.message) && error.message.includes(url),
  );
});

test('loadVfxBank rejects non-2xx HTTP responses with status', async () => {
  const loadVfxBank = requireLoader<VfxBank>('loadVfxBank');
  const url = 'https://pxs.test/vfx/unavailable.json';
  const fetchImpl = stubFetch(
    () => new Response('unavailable', { status: 503, statusText: 'Service Unavailable' }),
    [],
  );
  await assert.rejects(
    loadVfxBank(url, undefined, fetchImpl),
    (error: unknown) => error instanceof Error && /503/.test(error.message) && error.message.includes(url),
  );
});

test('loadRig rejects a wrong schemaVersion', async () => {
  const loadRig = requireLoader<RigCharacterBundle>('loadRig');
  const body = { ...RIG_FIXTURE, schemaVersion: 'pxs-rig-character/2' };
  const fetchImpl = stubFetch(() => jsonResponse(body), []);
  await assert.rejects(
    loadRig('https://pxs.test/rigs/wrong-schema.json', undefined, fetchImpl),
    (error: unknown) => error instanceof Error && /(schema|pxs-rig-character\/1)/i.test(error.message),
  );
});

test('loadVfxBank rejects a wrong schemaVersion', async () => {
  const loadVfxBank = requireLoader<VfxBank>('loadVfxBank');
  const body = { ...VFX_FIXTURE, schemaVersion: 'vfx-bank/2' };
  const fetchImpl = stubFetch(() => jsonResponse(body), []);
  await assert.rejects(
    loadVfxBank('https://pxs.test/vfx/wrong-schema.json', undefined, fetchImpl),
    (error: unknown) => error instanceof Error && /(schema|vfx-bank\/1)/i.test(error.message),
  );
});

test('loadRig rejects a malformed core rig shape', async () => {
  const loadRig = requireLoader<RigCharacterBundle>('loadRig');
  const body = { schemaVersion: 'pxs-rig-character/1', id: 'broken' };
  const fetchImpl = stubFetch(() => jsonResponse(body), []);
  await assert.rejects(
    loadRig('https://pxs.test/rigs/malformed.json', undefined, fetchImpl),
    (error: unknown) =>
      error instanceof Error && /(shape|required|missing|actions|profile|bundle)/i.test(error.message),
  );
});

test('loadVfxBank rejects a malformed core bank shape', async () => {
  const loadVfxBank = requireLoader<VfxBank>('loadVfxBank');
  const body = { schemaVersion: 'vfx-bank/1', assets: 'not-an-object' };
  const fetchImpl = stubFetch(() => jsonResponse(body), []);
  await assert.rejects(
    loadVfxBank('https://pxs.test/vfx/malformed.json', undefined, fetchImpl),
    (error: unknown) =>
      error instanceof Error && /(shape|required|missing|assets|object)/i.test(error.message),
  );
});

test('loadVfxBank rejects an empty VFX asset object with the asset id and field', async () => {
  const loadVfxBank = requireLoader<VfxBank>('loadVfxBank');
  const body = { schemaVersion: 'vfx-bank/1', assets: { empty_asset: {} } };
  const fetchImpl = stubFetch(() => jsonResponse(body), []);
  await assert.rejects(
    loadVfxBank('https://pxs.test/vfx/empty-asset.json', undefined, fetchImpl),
    (error: unknown) =>
      error instanceof Error &&
      error.message.includes('invalid VFX bank shape from https://pxs.test/vfx/empty-asset.json') &&
      error.message.includes('"empty_asset"') &&
      error.message.includes('schemaVersion'),
  );
});

test('loadVfxBank rejects a VFX asset with zero frame duration', async () => {
  const loadVfxBank = requireLoader<VfxBank>('loadVfxBank');
  const body = structuredClone(VFX_FIXTURE);
  const assets = body.assets as Record<string, Record<string, unknown>>;
  assets.vfx_slash_arc!.frameDurationMs = 0;
  const fetchImpl = stubFetch(() => jsonResponse(body), []);
  await assert.rejects(
    loadVfxBank('https://pxs.test/vfx/zero-duration.json', undefined, fetchImpl),
    (error: unknown) =>
      error instanceof Error &&
      error.message.includes('invalid VFX bank shape from https://pxs.test/vfx/zero-duration.json') &&
      error.message.includes('"vfx_slash_arc"') &&
      error.message.includes('frameDurationMs'),
  );
});

test('loadVfxBank rejects a VFX asset with a malformed strip', async () => {
  const loadVfxBank = requireLoader<VfxBank>('loadVfxBank');
  const body = structuredClone(VFX_FIXTURE);
  const assets = body.assets as Record<string, Record<string, unknown>>;
  const strip = assets.vfx_slash_arc!.strip as Record<string, unknown>;
  strip.width = 0;
  const fetchImpl = stubFetch(() => jsonResponse(body), []);
  await assert.rejects(
    loadVfxBank('https://pxs.test/vfx/malformed-strip.json', undefined, fetchImpl),
    (error: unknown) =>
      error instanceof Error &&
      error.message.includes('invalid VFX bank shape from https://pxs.test/vfx/malformed-strip.json') &&
      error.message.includes('"vfx_slash_arc"') &&
      error.message.includes('strip.width'),
  );
});

test('loadRig parses .json and .pxsrig URLs regardless of response Content-Type', async () => {
  const loadRig = requireLoader<RigCharacterBundle>('loadRig');
  const urls = [
    'https://pxs.test/rigs/cozy_48_pilot/rig.json',
    'https://pxs.test/rigs/cozy_48_pilot/rig.pxsrig',
  ];
  for (const url of urls) {
    for (const contentType of ['application/json', 'application/octet-stream', 'text/plain']) {
      const fetchImpl = stubFetch(
        () => new Response(JSON.stringify(RIG_FIXTURE), { status: 200, headers: { 'content-type': contentType } }),
        [],
      );
      const bundle = await loadRig(url, undefined, fetchImpl);
      assert.deepEqual(bundle, RIG_FIXTURE, `${url} with ${contentType}`);
    }
  }
  const wrongSchema = { ...RIG_FIXTURE, schemaVersion: 'pxs-rig-character/2' };
  const fetchImpl = stubFetch(
    () => new Response(JSON.stringify(wrongSchema), { status: 200, headers: { 'content-type': 'application/octet-stream' } }),
    [],
  );
  await assert.rejects(
    loadRig('https://pxs.test/rigs/wrong-schema.pxsrig', undefined, fetchImpl),
    (error: unknown) => error instanceof Error && /(schema|pxs-rig-character\/1)/i.test(error.message),
  );
});
