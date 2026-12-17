import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';

import {
  ACTION_LIB_VERSION,
  BASE_ID,
  PRESET_ACTION_IDS,
  validateV2Bundle,
} from '@pxs-gen/protocol';
import { exportCharacter } from '@pxs-gen/workspace';

import {
  loadViewerExtensions,
  loadViewerFile,
  loadViewerFiles,
  loadViewerZip,
} from '../assets/loaders.js';

const MIB = 1024 * 1024;

function baseBundle(extra: Record<string, unknown> = {}) {
  return {
    schemaVersion: 'pxs-gen/2.0',
    id: 'hero',
    base: BASE_ID,
    actionLib: ACTION_LIB_VERSION,
    palette: {
      ramps: { cloth: ['#112233', '#445566', '#778899'] },
      slotRamps: {},
      outline: 'classic_ink',
      ink: '#000000',
    },
    parts: {},
    equipment: {},
    ...extra,
  };
}

function extension(id: string, extra: Record<string, unknown> = {}) {
  return {
    schemaVersion: 'pxs-action-ext/2.0',
    id,
    name: `Extension ${id}`,
    loop: false,
    frames: [{ durationMs: 100, layers: {} }],
    ...extra,
  };
}

function jsonFile(name: string, value: unknown, type = 'application/json'): File {
  return new File([JSON.stringify(value)], name, { type });
}

function relativeFile(root: string, path: string, content: unknown): File {
  const text = typeof content === 'string' ? content : JSON.stringify(content);
  const file = new File([text], path.split('/').pop()!, { type: 'application/json' });
  Object.defineProperty(file, 'webkitRelativePath', { value: `${root}/${path}` });
  return file;
}

async function expectIssue(
  promise: Promise<unknown>,
  code: string,
  path?: string,
  messagePattern?: RegExp,
): Promise<void> {
  await assert.rejects(promise, (error: unknown) => {
    const failure = error as { name?: string; issues?: Array<{ code: string; path: string; message: string }> };
    assert.equal(failure?.name, 'V2ValidationError', `unexpected error: ${String(error)}`);
    assert.ok(Array.isArray(failure.issues), 'error must carry validation issues');
    assert.ok(
      failure.issues.some((issue) =>
        issue.code === code
        && (path === undefined || issue.path === path)
        && (messagePattern === undefined || messagePattern.test(issue.message))),
      `expected ${code} at ${path ?? '*'}${messagePattern ? ` matching ${messagePattern}` : ''}, got ${JSON.stringify(failure.issues)}`,
    );
    return true;
  });
}

interface ZipEntrySpec {
  name: string;
  data?: Uint8Array | string;
  method?: number;
  flags?: number;
  crc?: number;
  compressedSize?: number;
  uncompressedSize?: number;
  versionMadeBy?: number;
  externalAttributes?: number;
  localName?: string;
}

function makeZip(entries: ZipEntrySpec[]): Uint8Array {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const entry of entries) {
    const raw = typeof entry.data === 'string'
      ? Buffer.from(entry.data)
      : Buffer.from(entry.data ?? new Uint8Array());
    const method = entry.method ?? 0;
    const flags = entry.flags ?? 0;
    const compressed = method === 8 ? deflateRawSync(raw) : raw;
    const commonCrc = entry.crc ?? crc32(raw);
    const compressedSize = entry.compressedSize ?? compressed.length;
    const uncompressedSize = entry.uncompressedSize ?? raw.length;
    const nameBytes = Buffer.from(entry.name, 'utf8');
    const localNameBytes = Buffer.from(entry.localName ?? entry.name, 'utf8');

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(flags, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(commonCrc, 14);
    local.writeUInt32LE(compressedSize, 18);
    local.writeUInt32LE(uncompressedSize, 22);
    local.writeUInt16LE(localNameBytes.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, localNameBytes, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(entry.versionMadeBy ?? 20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(flags, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt32LE(commonCrc, 16);
    central.writeUInt32LE(compressedSize, 20);
    central.writeUInt32LE(uncompressedSize, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(entry.externalAttributes ?? 0, 38);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBytes);

    offset += local.length + localNameBytes.length + compressed.length;
  }
  const centralBytes = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBytes.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);
  return new Uint8Array(Buffer.concat([...locals, centralBytes, eocd]));
}

function zipFile(entries: ZipEntrySpec[], name = 'bundle.zip'): File {
  return new File([makeZip(entries)], name, { type: 'application/zip' });
}

test('loadViewerFile loads one self-contained V2Bundle JSON and validates it', async () => {
  const input = await loadViewerFile(jsonFile('hero.json', baseBundle()));
  assert.equal(input.bundle.id, 'hero');
  assert.deepEqual(input.bundle.actionExtensions, []);
  assert.deepEqual(input.diagnostics, []);
  assert.equal(validateV2Bundle(input.bundle).ok, true);

  const embedded = await loadViewerFile(jsonFile('hero.json', baseBundle({
    actionExtensions: [extension('embedded_1')],
  })));
  assert.deepEqual(embedded.bundle.actionExtensions.map((entry: { id: string }) => entry.id), ['embedded_1']);
});

test('malformed JSON, invalid UTF-8 and core-invalid bundles reject with diagnostics', async () => {
  await expectIssue(
    loadViewerFile(new File(['{"id":'], 'broken.json')),
    'V2_RASTER_INVALID',
    '/',
  );
  await expectIssue(
    loadViewerFile(new File([new Uint8Array([0xff, 0xfe, 0x00])], 'bad-utf8.json')),
    'V2_RASTER_INVALID',
    '/',
  );
  await expectIssue(
    loadViewerFile(jsonFile('bad.json', baseBundle({ actionLib: '9.9.9' }))),
    'V2_ACTIONLIB_UNSUPPORTED',
    '/actionLib',
  );
  const missingActionLib: Record<string, unknown> = baseBundle();
  delete missingActionLib.actionLib;
  await expectIssue(
    loadViewerFile(jsonFile('missing.json', missingActionLib)),
    'V2_FIELD_MISSING',
    '/actionLib',
  );
});

test('duplicate JSON keys are rejected at the object pointer including escaped keys', async () => {
  const raw = (text: string) => new File([text], 'dupe.json');
  await expectIssue(loadViewerFile(raw('{"id":"hero","id":"other"}')), 'V2_FIELD_FORBIDDEN', '/id');
  await expectIssue(
    loadViewerFile(raw('{"palette":{"ramps":{},"ramps":{}}}')),
    'V2_FIELD_FORBIDDEN',
    '/palette/ramps',
  );
  await expectIssue(
    loadViewerFile(raw('{"actionExtensions":[{"id":"x","id":"y"}]}')),
    'V2_FIELD_FORBIDDEN',
    '/actionExtensions/0/id',
  );
  await expectIssue(
    loadViewerFile(raw('{"a/b":{"c~d":1,"c~d":2}}')),
    'V2_FIELD_FORBIDDEN',
    '/a~1b/c~0d',
  );
  const escaped = JSON.stringify(baseBundle()).replace('"id":"hero"', '"id":"hero","\\u0069d":"other"');
  await expectIssue(loadViewerFile(raw(escaped)), 'V2_FIELD_FORBIDDEN', '/id');
});

test('folder normalization accepts one root entry, ignores auxiliary files and rejects ambiguous roots', async () => {
  const folder = await loadViewerFiles([
    relativeFile('drop', 'character.json', baseBundle()),
    relativeFile('drop', 'README.md', '# notes'),
    relativeFile('drop', 'assets/notes.json', '{"ignored":true}'),
  ]);
  assert.equal(folder.bundle.id, 'hero');
  assert.deepEqual(folder.bundle.actionExtensions, []);

  await expectIssue(
    loadViewerFiles([
      relativeFile('drop', 'character.json', baseBundle()),
      relativeFile('drop', 'bundle.json', baseBundle()),
    ]),
    'V2_FIELD_FORBIDDEN',
    '/',
  );
  await expectIssue(
    loadViewerFiles([relativeFile('drop', 'other.json', baseBundle())]),
    'V2_FIELD_FORBIDDEN',
    '/',
  );
  await expectIssue(
    loadViewerFiles([relativeFile('drop', 'README.md', 'only aux')]),
    'V2_FIELD_MISSING',
    '/',
  );
});

test('folder input rejects a co-dropped ZIP character while allowing extension JSON', async () => {
  await expectIssue(
    loadViewerFiles([
      relativeFile('drop', 'character.json', baseBundle()),
      zipFile([
        { name: 'bundle.json', data: JSON.stringify(baseBundle({ id: 'other' })) },
      ], 'other.zip'),
    ]),
    'V2_FIELD_FORBIDDEN',
    '/',
  );
  const mixed = await loadViewerFiles([
    relativeFile('drop', 'character.json', baseBundle()),
    jsonFile('extra.json', extension('folder_side_ext')),
  ]);
  assert.deepEqual(
    mixed.bundle.actionExtensions.map((entry: { id: string }) => entry.id),
    ['folder_side_ext'],
  );
});

test('extension merge order is embedded, dropped filename order, then sorted extensions/*.json', async () => {
  const files = [
    relativeFile('drop', 'character.json', baseBundle({
      actionExtensions: [extension('embedded_a'), extension('embedded_b')],
    })),
    relativeFile('drop', 'extensions/zeta.json', extension('zip_ext_z')),
    relativeFile('drop', 'extensions/alpha.json', extension('zip_ext_a')),
    relativeFile('drop', 'extensions/nested/ignored.json', '{"not":"an extension"}'),
    jsonFile('dropped-z.json', extension('drop_z')),
    jsonFile('dropped-a.json', extension('drop_a')),
  ];
  const input = await loadViewerFiles(files);
  assert.deepEqual(
    input.bundle.actionExtensions.map((entry: { id: string }) => entry.id),
    ['embedded_a', 'embedded_b', 'drop_a', 'drop_z', 'zip_ext_a', 'zip_ext_z'],
  );
  assert.equal(validateV2Bundle(input.bundle).ok, true);
});

test('extension-only drops and extension-before/after-character append preserve deterministic order', async () => {
  const patch = await loadViewerExtensions([
    jsonFile('z-late.json', extension('late_z')),
    jsonFile('a-early.json', extension('late_a')),
  ]);
  assert.deepEqual(
    patch.bundlePatch.actionExtensions.map((entry: { id: string }) => entry.id),
    ['late_a', 'late_z'],
  );
  assert.deepEqual(patch.diagnostics, []);

  const before = await loadViewerFiles([
    jsonFile('z-extension.json', extension('before_z')),
    jsonFile('hero.json', baseBundle({
      actionExtensions: [extension('embedded_first')],
    })),
    jsonFile('a-extension.json', extension('before_a')),
  ]);
  assert.deepEqual(
    before.bundle.actionExtensions.map((entry: { id: string }) => entry.id),
    ['embedded_first', 'before_a', 'before_z'],
  );

  const loaded = await loadViewerFile(jsonFile('hero.json', baseBundle()));
  const afterPatch = await loadViewerExtensions([jsonFile('after.json', extension('after_a'))]);
  const combined = {
    ...loaded.bundle,
    actionExtensions: [
      ...(loaded.bundle.actionExtensions ?? []),
      ...afterPatch.bundlePatch.actionExtensions,
    ],
  };
  assert.equal(validateV2Bundle(combined).ok, true);
  assert.deepEqual(combined.actionExtensions.map((entry: { id: string }) => entry.id), ['after_a']);
});

test('duplicate ids, preset collisions and more than eight extensions are rejected without mutating state', async () => {
  const presetId = PRESET_ACTION_IDS[0];
  await expectIssue(
    loadViewerExtensions([jsonFile('preset.json', extension(presetId))]),
    'V2_ACTION_DUPLICATE',
  );
  await expectIssue(
    loadViewerExtensions([
      jsonFile('a.json', extension('same_id')),
      jsonFile('b.json', extension('same_id')),
    ]),
    'V2_ACTION_DUPLICATE',
  );
  await expectIssue(
    loadViewerFiles([
      relativeFile('drop', 'character.json', baseBundle({
        actionExtensions: [extension('same_id')],
      })),
      jsonFile('dropped.json', extension('same_id')),
    ]),
    'V2_ACTION_DUPLICATE',
  );
  const nine = Array.from({ length: 9 }, (_, index) =>
    jsonFile(`ext-${index}.json`, extension(`ext_${index}`)));
  await expectIssue(loadViewerExtensions(nine), 'V2_LIMIT_EXCEEDED');

  const previous = await loadViewerFile(jsonFile('hero.json', baseBundle({
    actionExtensions: [extension('keep')],
  })));
  const snapshot = structuredClone(previous);
  const duplicatePatch = await loadViewerExtensions([jsonFile('keep.json', extension('keep'))]);
  const combined = {
    ...previous.bundle,
    actionExtensions: [
      ...(previous.bundle.actionExtensions ?? []),
      ...duplicatePatch.bundlePatch.actionExtensions,
    ],
  };
  assert.equal(validateV2Bundle(combined).ok, false);
  await assert.rejects(loadViewerFile(new File(['{'], 'broken.json')));
  assert.deepEqual(previous, snapshot);
  assert.equal(validateV2Bundle(previous.bundle).ok, true);
});

test('ZIP loads root character.json or bundle.json and merges inner extensions in sorted order', async () => {
  const file = zipFile([
    { name: 'character.json', data: JSON.stringify(baseBundle({
      actionExtensions: [extension('embedded')],
    })), method: 8 },
    { name: 'extensions/zeta.json', data: JSON.stringify(extension('zip_z')), method: 8 },
    { name: 'extensions/alpha.json', data: JSON.stringify(extension('zip_a')), method: 0 },
    { name: 'notes.txt', data: 'ignored auxiliary entry' },
  ]);
  const input = await loadViewerZip(file);
  assert.deepEqual(
    input.bundle.actionExtensions.map((entry: { id: string }) => entry.id),
    ['embedded', 'zip_a', 'zip_z'],
  );
  assert.equal(validateV2Bundle(input.bundle).ok, true);

  const viaBundle = await loadViewerZip(zipFile([
    { name: 'bundle.json', data: JSON.stringify(baseBundle({ id: 'second' })) },
  ]));
  assert.equal(viaBundle.bundle.id, 'second');
});

test('ZIP root-entry and unknown-root rules reject ambiguity', async () => {
  await expectIssue(
    loadViewerZip(zipFile([
      { name: 'character.json', data: JSON.stringify(baseBundle()) },
      { name: 'bundle.json', data: JSON.stringify(baseBundle()) },
    ])),
    'V2_FIELD_FORBIDDEN',
    '/',
  );
  await expectIssue(
    loadViewerZip(zipFile([
      { name: 'character.json', data: JSON.stringify(baseBundle()) },
      { name: 'other.json', data: JSON.stringify(baseBundle()) },
    ])),
    'V2_FIELD_FORBIDDEN',
    '/',
  );
  await expectIssue(
    loadViewerZip(zipFile([{ name: 'notes.txt', data: 'aux only' }])),
    'V2_FIELD_MISSING',
    '/',
  );
});

test('ZIP rejects absolute, dotdot, backslash, symlink, encrypted and duplicate entries', async () => {
  for (const badName of ['/character.json', '../character.json', 'a/../../character.json', 'a\\character.json']) {
    await expectIssue(
      loadViewerZip(zipFile([{ name: badName, data: JSON.stringify(baseBundle()) }])),
      'V2_FIELD_FORBIDDEN',
      '/',
    );
  }
  await expectIssue(
    loadViewerZip(zipFile([{
      name: 'character.json',
      data: JSON.stringify(baseBundle()),
      versionMadeBy: (3 << 8) | 20,
      externalAttributes: (0o120777 << 16) >>> 0,
    }])),
    'V2_FIELD_FORBIDDEN',
    '/',
  );
  await expectIssue(
    loadViewerZip(zipFile([{
      name: 'character.json',
      data: JSON.stringify(baseBundle()),
      externalAttributes: (0o120777 << 16) >>> 0,
    }])),
    'V2_FIELD_FORBIDDEN',
    '/',
  );
  await expectIssue(
    loadViewerZip(zipFile([{
      name: 'character.json',
      data: JSON.stringify(baseBundle()),
      flags: 1,
    }])),
    'V2_FIELD_FORBIDDEN',
    '/',
  );
  await expectIssue(
    loadViewerZip(zipFile([
      { name: 'character.json', data: JSON.stringify(baseBundle()) },
      { name: 'character.json', data: JSON.stringify(baseBundle()) },
    ])),
    'V2_FIELD_FORBIDDEN',
    '/',
  );
});

test('ZIP enforces 16 MiB compressed and 64 MiB expanded limits before allocating or inflating', async () => {
  let readCalled = false;
  const oversized = {
    name: 'huge.zip',
    size: 16 * MIB + 1,
    async arrayBuffer() {
      readCalled = true;
      throw new Error('arrayBuffer must not be called');
    },
  } as unknown as File;
  await expectIssue(loadViewerZip(oversized), 'V2_LIMIT_EXCEEDED', '/');
  assert.equal(readCalled, false);

  const declaredTooLarge = zipFile([
    { name: 'character.json', data: JSON.stringify(baseBundle()) },
    { name: 'aux.txt', data: 'x', method: 8, uncompressedSize: 64 * MIB + 1 },
  ]);
  await expectIssue(loadViewerZip(declaredTooLarge), 'V2_LIMIT_EXCEEDED', '/');

  const totalTooLarge = zipFile([
    { name: 'character.json', data: JSON.stringify(baseBundle()) },
    { name: 'aux-a.bin', data: 'a', method: 8, uncompressedSize: 33 * MIB },
    { name: 'aux-b.bin', data: 'b', method: 8, uncompressedSize: 33 * MIB },
  ]);
  await expectIssue(loadViewerZip(totalTooLarge), 'V2_LIMIT_EXCEEDED', '/');

  const liar = zipFile([{
    name: 'character.json',
    data: ' '.repeat(MIB),
    method: 8,
    uncompressedSize: 10,
  }]);
  await expectIssue(loadViewerZip(liar), 'V2_LIMIT_EXCEEDED', '/', /character\.json/);
});

test('ZIP malformed, truncated, unsupported compression and invalid UTF-8 map to V2_RASTER_INVALID', async () => {
  const valid = makeZip([{ name: 'character.json', data: JSON.stringify(baseBundle()) }]);
  await expectIssue(
    loadViewerZip(new File([valid.slice(0, valid.length - 5)], 'truncated.zip')),
    'V2_RASTER_INVALID',
    '/',
  );

  await expectIssue(
    loadViewerZip(zipFile([{
      name: 'character.json',
      data: JSON.stringify(baseBundle()),
      method: 12,
    }])),
    'V2_RASTER_INVALID',
    '/',
    /character\.json/,
  );

  const corrupt = makeZip([{
    name: 'character.json',
    data: JSON.stringify(baseBundle()),
    method: 8,
  }]);
  const corruptOffset = Buffer.from(corrupt).indexOf(Buffer.from('character.json')) + 'character.json'.length;
  corrupt[corruptOffset] = 0xff;
  corrupt[corruptOffset + 1] = 0xff;
  await expectIssue(
    loadViewerZip(new File([corrupt], 'corrupt.zip')),
    'V2_RASTER_INVALID',
    '/',
    /character\.json/,
  );

  await expectIssue(
    loadViewerZip(zipFile([{
      name: 'character.json',
      data: new Uint8Array([0xff, 0xfe, 0xfd]),
    }])),
    'V2_RASTER_INVALID',
    '/',
    /character\.json/,
  );

  await expectIssue(
    loadViewerZip(zipFile([{
      name: 'character.json',
      data: JSON.stringify(baseBundle()),
      compressedSize: 10_000,
    }])),
    'V2_RASTER_INVALID',
    '/',
    /character\.json/,
  );
});

test('ZIP validates compression method for directory entries too', async () => {
  await expectIssue(
    loadViewerZip(zipFile([
      { name: 'character.json', data: JSON.stringify(baseBundle()), method: 8 },
      { name: 'extensions/', data: '', method: 12 },
    ])),
    'V2_RASTER_INVALID',
    '/',
    /extensions\//,
  );
});

test('ZIP verifies CRC32 on stored payloads and final deflated bytes', async () => {
  const storedZip = Buffer.from(makeZip([{
    name: 'character.json',
    data: JSON.stringify(baseBundle()),
  }]));
  const idStart = storedZip.indexOf(Buffer.from('"id":"hero"'));
  assert.ok(idStart > 0);
  const corrupted = Buffer.from(storedZip);
  corrupted[idStart + 9] = '0'.charCodeAt(0);
  await expectIssue(
    loadViewerZip(new File([corrupted], 'bad-crc-stored.zip')),
    'V2_RASTER_INVALID',
    '/',
    /character\.json/,
  );

  const wrongCrc = crc32(Buffer.from(JSON.stringify(baseBundle({ id: 'other' }))));
  await expectIssue(
    loadViewerZip(zipFile([{
      name: 'character.json',
      data: JSON.stringify(baseBundle()),
      method: 8,
      crc: wrongCrc,
    }])),
    'V2_RASTER_INVALID',
    '/',
    /character\.json/,
  );
});

test('loadViewerFiles handles a zip with separately dropped extensions in spec order', async () => {
  const input = await loadViewerFiles([
    jsonFile('dropped.json', extension('drop_before_zip_ext')),
    zipFile([
      { name: 'character.json', data: JSON.stringify(baseBundle({
        actionExtensions: [extension('embedded_zip')],
      })), method: 8 },
      { name: 'extensions/inner.json', data: JSON.stringify(extension('zip_inner')), method: 8 },
    ]),
  ]);
  assert.deepEqual(
    input.bundle.actionExtensions.map((entry: { id: string }) => entry.id),
    ['embedded_zip', 'drop_before_zip_ext', 'zip_inner'],
  );
});

test('loadViewerZip reads a ZIP generated by workspace exportCharacter', async () => {
  const work = await mkdtemp(join(tmpdir(), 'pxs-gen-viewer-zip-'));
  try {
    const out = join(work, 'export');
    const result = await exportCharacter(
      {
        kind: 'bundle',
        path: fileURLToPath(new URL('../../../fixtures/starter-humanoid/character.json', import.meta.url)),
      },
      {
        out,
        formats: ['zip'],
        actions: ['idle'],
        scale: 1,
        padding: 0,
        facing: 'e',
        hideEquipment: false,
        background: 'transparent',
        extensions: [fileURLToPath(new URL('./fixtures/wave.json', import.meta.url))],
      },
    );
    assert.deepEqual(result.files, []);
    const zipBytes = await readFile(join(out, 'starter-humanoid.zip'));
    const input = await loadViewerZip(new File([zipBytes], 'starter-humanoid.zip', { type: 'application/zip' }));
    assert.equal(input.bundle.id, 'starter-humanoid');
    assert.deepEqual(
      input.bundle.actionExtensions.map((entry: { id: string }) => entry.id),
      ['wave'],
    );
    assert.equal(validateV2Bundle(input.bundle).ok, true);
  } finally {
    await rm(work, { recursive: true, force: true });
  }
});

test('loaders stay browser-only and index.html stays free of legacy token API', async () => {
  const loaders = await readFile(new URL('../assets/loaders.js', import.meta.url), 'utf8');
  assert.ok(loaders.length > 0, 'source scanned');
  assert.doesNotMatch(loaders, /\bfrom\s+['"]node:|\brequire\(|\bimport\s*\(\s*['"]node:/);
  assert.doesNotMatch(loaders, /\bfetch\(|XMLHttpRequest|WebSocket|EventSource|\/api\//);
  assert.doesNotMatch(loaders, /sessionStorage|localStorage|Authorization/);

  const html = await readFile(new URL('../assets/index.html', import.meta.url), 'utf8');
  assert.ok(html.length > 0, 'source scanned');
  assert.doesNotMatch(html, /\btoken\b|\/api\//i);
});
