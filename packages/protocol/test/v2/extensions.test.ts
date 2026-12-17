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
      {
        durationMs: 100,
        layers: {
          legs: { dx: 1, dy: -1, variant: 'walk_a' },
          arms: { variant: 'guard_low' },
        },
      },
      { durationMs: 160, layers: { legs: {} } },
    ],
    layers: ['legs', 'arms', 'vfx'],
  };
}

function expectIssue(result: V2ValidationResult, code: string, path: string): void {
  assert.equal(result.ok, false);
  assert.ok(
    result.issues.some((issue) => issue.code === code && issue.path === path),
    `expected ${code} at ${path}, got ${JSON.stringify(result.issues)}`,
  );
}

test('valid pxs-action-ext/2.0 extension passes standalone validation with relative paths', () => {
  const result = validateActionExtension(validExtension());
  assert.equal(result.ok, true, JSON.stringify(result.issues));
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

test('unknown root, frame and transform fields are rejected at exact JSON Pointers', () => {
  const root = { ...validExtension(), slots: ['head'] };
  expectIssue(validateActionExtension(root), 'V2_FIELD_FORBIDDEN', '/slots');

  const legacyFrame = validExtension();
  (legacyFrame.frames as Record<string, unknown>[])[0] = {
    ...(legacyFrame.frames as Record<string, unknown>[])[0],
    pose: 'default',
  };
  expectIssue(validateActionExtension(legacyFrame), 'V2_FIELD_FORBIDDEN', '/frames/0/pose');

  const legacyOffsets = validExtension();
  (legacyOffsets.frames as Record<string, unknown>[])[0] = {
    durationMs: 100,
    dx: 1,
    dy: -1,
    flip: true,
    layers: {},
  };
  expectIssue(validateActionExtension(legacyOffsets), 'V2_FIELD_FORBIDDEN', '/frames/0/dx');
  expectIssue(validateActionExtension(legacyOffsets), 'V2_FIELD_FORBIDDEN', '/frames/0/dy');
  expectIssue(validateActionExtension(legacyOffsets), 'V2_FIELD_FORBIDDEN', '/frames/0/flip');

  const nested = validExtension();
  const frames = nested.frames as Record<string, Record<string, Record<string, unknown>>>[];
  frames[0].layers.legs.rotate = 45;
  nested.layers = ['legs'];
  nested.extra = { nested: true };
  const result = validateActionExtension(nested);
  expectIssue(result, 'V2_FIELD_FORBIDDEN', '/extra');
  expectIssue(result, 'V2_FIELD_FORBIDDEN', '/frames/0/layers/legs/rotate');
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
  expectIssue(validateActionExtension({ ...validExtension(), id: 'attack_dual' }), 'V2_ACTION_DUPLICATE', '/id');
  expectIssue(
    validateActionExtension({ ...validExtension(), id: 'custom_dash' }, { extensionIds: ['custom_dash'] }),
    'V2_ACTION_DUPLICATE',
    '/id',
  );
  expectIssue(
    validateActionExtension(
      { ...validExtension(), id: 'preset_like' },
      { presetIds: ['preset_like'], extensionIds: [] },
    ),
    'V2_ACTION_DUPLICATE',
    '/id',
  );
});

test('extension name, loop and frames are shape-checked', () => {
  expectIssue(
    validateActionExtension({ ...validExtension(), name: 4 }),
    'V2_ACTION_INVALID',
    '/name',
  );
  const missingLoop = validExtension();
  delete missingLoop.loop;
  expectIssue(validateActionExtension(missingLoop), 'V2_FIELD_MISSING', '/loop');
  expectIssue(
    validateActionExtension({ ...validExtension(), loop: 'no' }),
    'V2_ACTION_INVALID',
    '/loop',
  );
  expectIssue(
    validateActionExtension({ ...validExtension(), frames: [] }),
    'V2_ACTION_INVALID',
    '/frames',
  );
  expectIssue(
    validateActionExtension({ ...validExtension(), frames: {} }),
    'V2_ACTION_INVALID',
    '/frames',
  );
  const missingFrames = validExtension();
  delete missingFrames.frames;
  expectIssue(validateActionExtension(missingFrames), 'V2_FIELD_MISSING', '/frames');
  const tooMany = validateActionExtension({
    ...validExtension(),
    frames: Array.from({ length: 257 }, () => ({ durationMs: 10, layers: {} })),
  });
  expectIssue(tooMany, 'V2_LIMIT_EXCEEDED', '/frames');
});

test('extension frames enforce per-layer schema bounds', () => {
  const cases: Array<[Record<string, unknown>, string, string]> = [
    [{ durationMs: 0, layers: {} }, 'V2_FRAME_INVALID', '/frames/0/durationMs'],
    [{ durationMs: 1001, layers: {} }, 'V2_FRAME_INVALID', '/frames/0/durationMs'],
    [{ durationMs: 10.5, layers: {} }, 'V2_FRAME_INVALID', '/frames/0/durationMs'],
    [{ durationMs: Number.NaN, layers: {} }, 'V2_FRAME_INVALID', '/frames/0/durationMs'],
    [{ durationMs: '10', layers: {} }, 'V2_FRAME_INVALID', '/frames/0/durationMs'],
    [{ durationMs: 10 }, 'V2_LAYER_UNKNOWN', '/frames/0/layers'],
    [{ durationMs: 10, layers: [] }, 'V2_LAYER_UNKNOWN', '/frames/0/layers'],
    [{ durationMs: 10, layers: { hat: {} } }, 'V2_LAYER_UNKNOWN', '/frames/0/layers'],
    [{ durationMs: 10, layers: { legs: { dx: -21 } } }, 'V2_FRAME_INVALID', '/frames/0/layers/legs/dx'],
    [{ durationMs: 10, layers: { legs: { dx: 10 } } }, 'V2_FRAME_INVALID', '/frames/0/layers/legs/dx'],
    [{ durationMs: 10, layers: { legs: { dx: 1.5 } } }, 'V2_FRAME_INVALID', '/frames/0/layers/legs/dx'],
    [{ durationMs: 10, layers: { legs: { dy: -7 } } }, 'V2_FRAME_INVALID', '/frames/0/layers/legs/dy'],
    [{ durationMs: 10, layers: { legs: { dy: 11 } } }, 'V2_FRAME_INVALID', '/frames/0/layers/legs/dy'],
    [{ durationMs: 10, layers: { legs: { variant: 'hover' } } }, 'V2_POSE_UNKNOWN', '/frames/0/layers/legs/variant'],
    [{ durationMs: 10, layers: { legs: { variant: 7 } } }, 'V2_POSE_UNKNOWN', '/frames/0/layers/legs/variant'],
    [{ durationMs: 10, layers: { legs: { hidden: 'yes' } } }, 'V2_FRAME_INVALID', '/frames/0/layers/legs/hidden'],
    [{ durationMs: 10, layers: { legs: { partOverride: 'vfx_slash_arc' } } }, 'V2_FRAME_INVALID', '/frames/0/layers/legs/partOverride'],
    [{ durationMs: 10, layers: { vfx: { partOverride: 'Bad Id' } } }, 'V2_ID_INVALID', '/frames/0/layers/vfx/partOverride'],
    [{ durationMs: 10, layers: { vfx: { partOverride: 5 } } }, 'V2_FRAME_INVALID', '/frames/0/layers/vfx/partOverride'],
  ];
  for (const [frame, code, path] of cases) {
    expectIssue(validateActionExtension({ ...validExtension(), frames: [frame] }), code, path);
  }
  const boundary = validateActionExtension({
    ...validExtension(),
    layers: ['legs', 'vfx'],
    frames: [{
      durationMs: 1000,
      layers: {
        legs: { dx: 9, dy: 10, variant: 'default', hidden: true },
        vfx: { partOverride: 'vfx_slash_arc' },
      },
    }],
  });
  assert.equal(boundary.ok, true, JSON.stringify(boundary.issues));
  const nullOverride = validateActionExtension({
    ...validExtension(),
    layers: ['vfx'],
    frames: [{ durationMs: 10, layers: { vfx: { partOverride: null } } }],
  });
  assert.equal(nullOverride.ok, true, JSON.stringify(nullOverride.issues));
});

test('extension frame transforms outside layers scope are rejected', () => {
  expectIssue(
    validateActionExtension({
      ...validExtension(),
      layers: ['legs'],
    }),
    'V2_LAYER_UNKNOWN',
    '/frames/0/layers/arms',
  );
  const emptyScope = validateActionExtension({
    ...validExtension(),
    layers: [],
  });
  expectIssue(emptyScope, 'V2_LAYER_UNKNOWN', '/frames/0/layers/legs');
});

test('extension layers reject unknown and duplicate entries while preserving subset order', () => {
  for (const layer of ['hat', 3]) {
    expectIssue(
      validateActionExtension({ ...validExtension(), layers: ['legs', layer] }),
      'V2_LAYER_UNKNOWN',
      '/layers/1',
    );
  }
  expectIssue(
    validateActionExtension({ ...validExtension(), layers: ['arms', 'arms'] }),
    'V2_LAYER_UNKNOWN',
    '/layers/1',
  );
  expectIssue(
    validateActionExtension({ ...validExtension(), layers: 'arms' }),
    'V2_ACTION_INVALID',
    '/layers',
  );
  const subset = validateActionExtension({
    ...validExtension(),
    layers: ['vfx', 'arms'],
    frames: [
      { durationMs: 100, layers: { arms: { variant: 'strike' } } },
      { durationMs: 160, layers: { vfx: { partOverride: 'vfx_slash_arc' } } },
    ],
  });
  assert.equal(subset.ok, true, JSON.stringify(subset.issues));
});

test('extension with more than nine layer keys is rejected', () => {
  const layers: Record<string, unknown> = {};
  for (let index = 0; index < 10; index += 1) layers[`l${index}`] = {};
  expectIssue(
    validateActionExtension({ ...validExtension(), layers: undefined, frames: [{ durationMs: 10, layers }] }),
    'V2_LAYER_UNKNOWN',
    '/frames/0/layers',
  );
});

test('extension frame layer variants enforce the preset whitelist', () => {
  const withVariant = (layer: string, variant: unknown) => {
    const ext = validExtension();
    delete ext.layers;
    (ext.frames as Record<string, unknown>[])[0] = { durationMs: 100, layers: { [layer]: { variant } } };
    return validateActionExtension(ext);
  };
  for (const [layer, variant] of [
    ['head', 'thrust'],
    ['head', 'default'],
    ['torso', 'walk_a'],
    ['torso', 'default'],
    ['legs', 'windup'],
    ['arms', 'pass_a'],
    ['bust', 'windup'],
  ] as const) {
    const result = withVariant(layer, variant);
    assert.equal(result.ok, false, `${layer}.${variant}`);
    assert.ok(
      result.issues.some((issue) => issue.code === 'V2_ACTION_INVALID' && issue.path === `/frames/0/layers/${layer}/variant`),
      `${layer}.${variant}: ${JSON.stringify(result.issues)}`,
    );
  }
  const allowed: Array<[string, readonly string[]]> = [
    ['legs', ['default', 'walk_a', 'pass_a', 'walk_b', 'pass_b', 'strike']],
    ['arms', ['default', 'walk_a', 'walk_b', 'windup', 'strike', 'follow', 'thrust', 'guard_low', 'upward']],
    ['bust', ['default', 'follow', 'walk_a', 'walk_b', 'strike']],
    ['cape', ['default', 'back_swing', 'thrust']],
    ['weapon', ['back_swing']],
    ['vfx', ['back_swing']],
  ];
  for (const [layer, variants] of allowed) {
    for (const variant of variants) {
      const result = withVariant(layer, variant);
      assert.equal(result.ok, true, `${layer}.${variant}: ${JSON.stringify(result.issues)}`);
    }
  }
  const unknown = withVariant('legs', 'hover');
  assert.ok(unknown.issues.some((issue) => issue.code === 'V2_POSE_UNKNOWN' && issue.path === '/frames/0/layers/legs/variant'));
});

test('extension validation is total for malformed roots, cycles and non-finite values', () => {
  const cyclic: Record<string, unknown> = validExtension();
  cyclic.self = cyclic;
  const selfFrame: Record<string, unknown> = { durationMs: 10, layers: {} };
  selfFrame.layers = selfFrame as unknown as Record<string, unknown>;
  for (const input of [null, undefined, 42, 'ext', [], true, cyclic, { ...validExtension(), frames: [selfFrame] }]) {
    assert.doesNotThrow(() => validateActionExtension(input));
    const result = validateActionExtension(input);
    assert.equal(result.ok, false);
  }
  expectIssue(
    validateActionExtension({
      ...validExtension(),
      layers: undefined,
      frames: [{ durationMs: Number.POSITIVE_INFINITY, layers: {} }],
    }),
    'V2_FRAME_INVALID',
    '/frames/0/durationMs',
  );
});
