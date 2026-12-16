import test from 'node:test';
import assert from 'node:assert/strict';

import {
  validateActionExtension,
  V2_ACTION_EXTENSION_SCHEMA_VERSION,
  type V2ValidationResult,
} from '../../src/index.ts';

function validExtension(): Record<string, unknown> {
  return {
    schemaVersion: V2_ACTION_EXTENSION_SCHEMA_VERSION,
    id: 'custom_dash',
    name: 'Custom Dash',
    loop: false,
    frames: [
      { pose: 'walk_a', durationMs: 100, dx: 1, dy: -1, flip: true },
      { pose: 'default', durationMs: 160 },
    ],
    layers: ['legs', 'arms'],
  };
}

test('valid pxs-action-ext/2.0 extension passes standalone validation with relative paths', () => {
  const result = validateActionExtension(validExtension());
  assert.equal(result.ok, true);
  assert.deepEqual(result.issues, []);
});

test('extension schema version is required and closed to pxs-action-ext/2.0', () => {
  const missing = validExtension();
  delete missing.schemaVersion;
  const missingResult = validateActionExtension(missing);
  assert.equal(missingResult.ok, false);
  assert.deepEqual(
    missingResult.issues.map((issue) => [issue.code, issue.path]),
    [['V2_SCHEMA_REQUIRED', '/schemaVersion']],
  );
  const wrong = { ...validExtension(), schemaVersion: 'pxs-action-ext/1.0' };
  const wrongResult = validateActionExtension(wrong);
  assert.equal(wrongResult.ok, false);
  assert.deepEqual(
    wrongResult.issues.map((issue) => [issue.code, issue.path]),
    [['V2_SCHEMA_UNSUPPORTED', '/schemaVersion']],
  );
});

test('unknown root and nested fields are rejected with exact JSON Pointers', () => {
  const root = { ...validExtension(), slots: ['head'] };
  const rootResult = validateActionExtension(root);
  assert.equal(rootResult.ok, false);
  assert.ok(rootResult.issues.some(
    (issue) => issue.code === 'V2_FIELD_FORBIDDEN' && issue.path === '/slots',
  ));

  const extension = validExtension();
  const frames = extension.frames as Record<string, unknown>[];
  frames[0] = { ...frames[0], ease: 'linear' };
  extension.layers = ['legs'];
  extension.extra = { nested: true };
  const nested = validateActionExtension(extension);
  assert.ok(nested.issues.some(
    (issue) => issue.code === 'V2_FIELD_FORBIDDEN' && issue.path === '/extra',
  ));
  assert.ok(nested.issues.some(
    (issue) => issue.code === 'V2_FIELD_FORBIDDEN' && issue.path === '/frames/0/ease',
  ));
});

test('extension ids reject malformed syntax, presets and earlier extensions', () => {
  for (const id of ['BadId', '-leading', '', 'a'.repeat(65), 'has/slash']) {
    const result = validateActionExtension({ ...validExtension(), id });
    assert.equal(result.ok, false);
    assert.deepEqual(
      result.issues.map((issue) => [issue.code, issue.path]),
      [['V2_ID_INVALID', '/id']],
      `id ${JSON.stringify(id)}`,
    );
  }
  const preset = validateActionExtension({ ...validExtension(), id: 'attack_dual' });
  assert.equal(preset.ok, false);
  assert.ok(preset.issues.some(
    (issue) => issue.code === 'V2_ACTION_DUPLICATE' && issue.path === '/id',
  ));
  const earlier = validateActionExtension(
    { ...validExtension(), id: 'custom_dash' },
    { extensionIds: ['custom_dash', 'other_ext'] },
  );
  assert.equal(earlier.ok, false);
  assert.ok(earlier.issues.some(
    (issue) => issue.code === 'V2_ACTION_DUPLICATE' && issue.path === '/id',
  ));
  const customContext = validateActionExtension(
    { ...validExtension(), id: 'preset_like' },
    { presetIds: ['preset_like'], extensionIds: [] },
  );
  assert.equal(customContext.ok, false);
  assert.ok(customContext.issues.some(
    (issue) => issue.code === 'V2_ACTION_DUPLICATE' && issue.path === '/id',
  ));
});

test('extension name, loop and frames are shape-checked', () => {
  const badName = validateActionExtension({ ...validExtension(), name: 4 });
  assert.ok(badName.issues.some(
    (issue) => issue.code === 'V2_ACTION_INVALID' && issue.path === '/name',
  ));
  const missingLoop = validExtension();
  delete missingLoop.loop;
  const missingLoopResult = validateActionExtension(missingLoop);
  assert.ok(missingLoopResult.issues.some(
    (issue) => issue.code === 'V2_FIELD_MISSING' && issue.path === '/loop',
  ));
  const badLoop = validateActionExtension({ ...validExtension(), loop: 'no' });
  assert.ok(badLoop.issues.some(
    (issue) => issue.code === 'V2_ACTION_INVALID' && issue.path === '/loop',
  ));
  const empty = validateActionExtension({ ...validExtension(), frames: [] });
  assert.ok(empty.issues.some(
    (issue) => issue.code === 'V2_ACTION_INVALID' && issue.path === '/frames',
  ));
  const notArray = validateActionExtension({ ...validExtension(), frames: {} });
  assert.ok(notArray.issues.some(
    (issue) => issue.code === 'V2_ACTION_INVALID' && issue.path === '/frames',
  ));
  const tooMany = validateActionExtension({
    ...validExtension(),
    frames: Array.from({ length: 257 }, () => ({ pose: 'default', durationMs: 10 })),
  });
  assert.ok(tooMany.issues.some(
    (issue) => issue.code === 'V2_LIMIT_EXCEEDED' && issue.path === '/frames',
  ));
});

test('extension frames enforce closed poses, duration and offset bounds', () => {
  const invalidFrames: Array<[Record<string, unknown>, string, string]> = [
    [{ pose: 'hover', durationMs: 10 }, 'V2_POSE_UNKNOWN', '/frames/0/pose'],
    [{ pose: 7, durationMs: 10 }, 'V2_POSE_UNKNOWN', '/frames/0/pose'],
    [{ durationMs: 10 }, 'V2_FIELD_MISSING', '/frames/0/pose'],
    [{ pose: 'default' }, 'V2_FIELD_MISSING', '/frames/0/durationMs'],
    [{ pose: 'default', durationMs: 0 }, 'V2_FRAME_INVALID', '/frames/0/durationMs'],
    [{ pose: 'default', durationMs: 1001 }, 'V2_FRAME_INVALID', '/frames/0/durationMs'],
    [{ pose: 'default', durationMs: 10.5 }, 'V2_FRAME_INVALID', '/frames/0/durationMs'],
    [{ pose: 'default', durationMs: Number.NaN }, 'V2_FRAME_INVALID', '/frames/0/durationMs'],
    [{ pose: 'default', durationMs: Number.POSITIVE_INFINITY }, 'V2_FRAME_INVALID', '/frames/0/durationMs'],
    [{ pose: 'default', durationMs: '10' }, 'V2_FRAME_INVALID', '/frames/0/durationMs'],
    [{ pose: 'default', durationMs: 10, dx: -21 }, 'V2_FRAME_INVALID', '/frames/0/dx'],
    [{ pose: 'default', durationMs: 10, dx: 10 }, 'V2_FRAME_INVALID', '/frames/0/dx'],
    [{ pose: 'default', durationMs: 10, dx: 1.5 }, 'V2_FRAME_INVALID', '/frames/0/dx'],
    [{ pose: 'default', durationMs: 10, dy: -7 }, 'V2_FRAME_INVALID', '/frames/0/dy'],
    [{ pose: 'default', durationMs: 10, dy: 11 }, 'V2_FRAME_INVALID', '/frames/0/dy'],
    [{ pose: 'default', durationMs: 1000, dx: 9, dy: 10, flip: true }, '', ''],
  ];
  for (const [frame, expectedCode, expectedPath] of invalidFrames) {
    const result = validateActionExtension({ ...validExtension(), frames: [frame] });
    if (expectedCode === '') {
      assert.equal(result.ok, true, `boundary frame should be valid: ${JSON.stringify(frame)}`);
      continue;
    }
    assert.equal(result.ok, false, JSON.stringify(frame));
    assert.ok(
      result.issues.some((issue) => issue.code === expectedCode && issue.path === expectedPath),
      `expected ${expectedCode} at ${expectedPath}, got ${JSON.stringify(result.issues)}`,
    );
  }
});

test('extension layers reject unknown and duplicate entries while preserving subset order', () => {
  for (const layer of ['hat', 3]) {
    const result = validateActionExtension({ ...validExtension(), layers: ['legs', layer] });
    assert.equal(result.ok, false);
    assert.ok(result.issues.some(
      (issue) => issue.code === 'V2_LAYER_UNKNOWN' && issue.path === '/layers/1',
    ));
  }
  const duplicate = validateActionExtension({ ...validExtension(), layers: ['arms', 'arms'] });
  assert.equal(duplicate.ok, false);
  assert.ok(duplicate.issues.some(
    (issue) => issue.code === 'V2_LAYER_UNKNOWN' && issue.path === '/layers/1',
  ));
  const notArray = validateActionExtension({ ...validExtension(), layers: 'arms' });
  assert.equal(notArray.ok, false);
  assert.ok(notArray.issues.some(
    (issue) => issue.code === 'V2_ACTION_INVALID' && issue.path === '/layers',
  ));
  const subset = validateActionExtension({ ...validExtension(), layers: ['vfx', 'cape'] });
  assert.equal(subset.ok, true);
});

test('extension validation is total for malformed roots, cycles and non-finite values', () => {
  const cyclic: Record<string, unknown> = validExtension();
  cyclic.self = cyclic;
  const selfFrame: Record<string, unknown> = { pose: 'default', durationMs: 10 };
  selfFrame.flip = selfFrame as unknown as boolean;
  for (const input of [null, undefined, 42, 'ext', [], true, cyclic, { ...validExtension(), frames: [selfFrame] }]) {
    assert.doesNotThrow(() => validateActionExtension(input));
    const result = validateActionExtension(input);
    assert.equal(result.ok, false);
  }
});
