import test from 'node:test';
import assert from 'node:assert/strict';

import { validateBundle, validateExtensionNamespace } from '@pxs-gen/protocol';

import { MATTER_NAMESPACE, registerMatterExtension, validateMatterPayload } from '../src/schema.ts';
import { SHARED_BUNDLE } from '../../../fixtures/shared-character.ts';

test('valid structured payload passes with no issues', () => {
  const payload = {
    materials: {
      synthetic_linen: { density: 0.4, hardness: 2, conductivity: 0.1, traits: ['soft', 'dyeable'] },
      synthetic_oak: { ref: 'synthetic_wood', density: 0.7 },
    },
    default: 'synthetic_linen',
    bySlot: {
      hand: { ref: 'synthetic_oak', hardness: 4 },
      body: 'synthetic_linen',
    },
    zones: { chest: [1, 2, 3] },
    note: ['opaque', true],
    extra: { untouched: 1 },
  };
  assert.deepEqual(validateMatterPayload(payload), []);
});

test('each malformed known field yields one EXT_SHAPE error at its exact path', () => {
  const cases: Array<[string, unknown, string]> = [
    ['non-object payload', 'opaque', 'pxs.matter'],
    ['null payload', null, 'pxs.matter'],
    ['array payload', [], 'pxs.matter'],
    ['materials as array', { materials: [] }, 'pxs.matter.materials'],
    ['materials.x as string', { materials: { x: 'steel' } }, 'pxs.matter.materials.x'],
    ['default as number', { default: 3 }, 'pxs.matter.default'],
    ['bySlot as array', { bySlot: [] }, 'pxs.matter.bySlot'],
    ['bySlot.hand as number', { bySlot: { hand: 7 } }, 'pxs.matter.bySlot.hand'],
    ['materials.x.ref as number', { materials: { x: { ref: 3 } } }, 'pxs.matter.materials.x.ref'],
    ['materials.x.density as NaN', { materials: { x: { density: Number.NaN } } }, 'pxs.matter.materials.x.density'],
    ['bySlot.hand.hardness as string', { bySlot: { hand: { hardness: 'hard' } } }, 'pxs.matter.bySlot.hand.hardness'],
    [
      'default.conductivity as Infinity',
      { default: { conductivity: Number.POSITIVE_INFINITY } },
      'pxs.matter.default.conductivity',
    ],
    ['materials.x.traits with number entry', { materials: { x: { traits: ['soft', 3] } } }, 'pxs.matter.materials.x.traits'],
  ];
  for (const [label, payload, path] of cases) {
    const issues = validateMatterPayload(payload);
    assert.equal(issues.length, 1, `${label} yields exactly one issue`);
    assert.deepEqual(
      { code: issues[0]!.code, severity: issues[0]!.severity, path: issues[0]!.path },
      { code: 'EXT_SHAPE', severity: 'error', path },
      label,
    );
    assert.equal(typeof issues[0]!.message, 'string', `${label} has a message`);
  }
});

test('legacy opaque matter payloads validate with no issues', () => {
  assert.deepEqual(
    validateMatterPayload({ bySlot: { undercloth: 'synthetic_linen' }, note: ['opaque', 1, true] }),
    [],
  );
  assert.deepEqual(
    validateMatterPayload({
      bySlot: { wood: 'synthetic_oak', hair: 'synthetic_oak', metal: 'synthetic_iron' },
      note: ['opaque', 2, true],
    }),
    [],
  );
});

test('unknown keys, zones and opaque notes are preserved untouched', () => {
  for (const payload of [
    { zones: { layers: [1, 2] }, note: { anything: true }, extra: [null, 1] },
    { materials: { x: { extra: { arbitrary: true } } }, bySlot: { hand: 'linen' }, unknown: 'kept' },
  ]) {
    assert.deepEqual(validateMatterPayload(payload), []);
  }
});

test('registerMatterExtension replaces the opaque validator and is idempotent', () => {
  const malformed = { materials: { x: 'not-an-object' } };
  const host = { id: 'part-a', extensions: { [MATTER_NAMESPACE]: malformed } };
  assert.deepEqual(validateExtensionNamespace(host, 'part', MATTER_NAMESPACE).issues, []);
  const bundleBefore = validateBundle(SHARED_BUNDLE);

  registerMatterExtension();
  const strictIssues = validateExtensionNamespace(host, 'part', MATTER_NAMESPACE).issues;
  assert.equal(strictIssues.length, 1);
  assert.equal(strictIssues[0]!.code, 'EXT_SHAPE');
  assert.equal(strictIssues[0]!.severity, 'error');
  assert.equal(strictIssues[0]!.path, 'pxs.matter.materials.x');

  registerMatterExtension();
  assert.deepEqual(validateExtensionNamespace(host, 'part', MATTER_NAMESPACE).issues, strictIssues);
  assert.deepEqual(validateBundle(SHARED_BUNDLE), bundleBefore);
});
