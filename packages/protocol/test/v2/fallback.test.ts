import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ACTION_LIBRARY,
  ACTION_LIB_VERSION,
  BASE_ID,
  GENERIC_VFX_IDS,
  HUMANOID_64_BASE,
  POSE_VARIANTS,
  PRESET_ACTION_IDS,
  V2ValidationError,
  createHumanoid64WhiteboxBundle,
  resolvePose,
  resolveV2Bundle,
  type ActionExtension,
  type ActionFrame,
  type PoseVariant,
  type PresetAction,
  type PresetActionId,
  type V2Bundle,
} from '../../src/index.ts';

const EXPECTED_CHAINS: Readonly<Record<PoseVariant, readonly PoseVariant[]>> = {
  default: ['default'],
  thrust: ['thrust', 'strike', 'default'],
  pass_a: ['pass_a', 'walk_a', 'default'],
  pass_b: ['pass_b', 'walk_b', 'default'],
  guard_low: ['guard_low', 'idle_a', 'default'],
  upward: ['upward', 'windup', 'default'],
  back_swing: ['back_swing', 'follow', 'default'],
  windup: ['windup', 'idle_a', 'default'],
  strike: ['strike', 'follow', 'default'],
  follow: ['follow', 'strike', 'default'],
  idle_a: ['idle_a', 'idle_b', 'default'],
  idle_b: ['idle_b', 'idle_a', 'default'],
  walk_a: ['walk_a', 'walk_b', 'default'],
  walk_b: ['walk_b', 'walk_a', 'default'],
};

function minimalBundle(): Record<string, unknown> {
  return {
    schemaVersion: 'pxs-gen/2.0',
    id: 'hero',
    base: BASE_ID,
    actionLib: ACTION_LIB_VERSION,
    palette: {
      ramps: {},
      slotRamps: {},
      outline: 'classic_ink',
      ink: '#000000',
    },
    parts: {},
    equipment: {},
  };
}

function cloneLibrary(): Record<PresetActionId, PresetAction> {
  return JSON.parse(JSON.stringify(ACTION_LIBRARY)) as Record<PresetActionId, PresetAction>;
}

function extension(overrides: Partial<ActionExtension> = {}): ActionExtension {
  return {
    schemaVersion: 'pxs-action-ext/2.0',
    id: 'custom_ext',
    name: 'Custom Ext',
    loop: false,
    frames: [{ durationMs: 100, layers: { arms: { variant: 'thrust' } } }],
    ...overrides,
  };
}

function assertThrowsActionInvalid(fn: () => unknown, label = '', path = '/actions'): void {
  assert.throws(fn, (error: unknown) => {
    assert.ok(error instanceof V2ValidationError, label);
    assert.ok(
      error.issues.some((entry) => entry.code === 'V2_ACTION_INVALID' && entry.path === path),
      `${label}: ${JSON.stringify(error.issues)}`,
    );
    return true;
  });
}

function assertDeepFrozen(value: unknown): void {
  if (value === null || typeof value !== 'object') return;
  assert.equal(Object.isFrozen(value), true);
  if (Array.isArray(value)) {
    value.forEach(assertDeepFrozen);
    return;
  }
  for (const entry of Object.values(value as Record<string, unknown>)) assertDeepFrozen(entry);
}

function withPart(
  slot: string,
  part: Record<string, unknown>,
  extra?: (bundle: Record<string, unknown>) => void,
): Record<string, unknown> {
  const bundle = minimalBundle();
  bundle.palette = {
    ramps: { steel: ['#111111', '#222222', '#333333'] },
    slotRamps: { [slot]: 'steel' },
    outline: 'classic_ink',
    ink: '#000000',
  };
  bundle.parts = { [slot]: part };
  bundle.equipment = slot === 'chest' || slot === 'cape' || slot === 'weapon' || slot === 'helmet' || slot === 'hair' || slot === 'offhand'
    ? { [slot]: part.id }
    : {};
  extra?.(bundle);
  return bundle;
}

test('every fallback table row resolves deterministically in exact chain order', () => {
  assert.deepEqual(Object.keys(EXPECTED_CHAINS).sort(), [...POSE_VARIANTS].sort());
  for (const requested of POSE_VARIANTS) {
    const chain = EXPECTED_CHAINS[requested];
    assert.ok(chain.includes('default'), `${requested} must end in default`);

    const exact = resolvePose(requested, Object.fromEntries(chain.map((pose) => [pose, {}])));
    assert.deepEqual(exact, { used: requested, chain });
    assert.deepEqual(resolvePose(requested, Object.fromEntries(chain.map((pose) => [pose, {}]))), exact);

    chain.forEach((candidate, index) => {
      if (index === 0) return;
      const available: Record<string, unknown> = { unrelated: {} };
      for (const pose of chain.slice(index)) available[pose] = {};
      assert.deepEqual(
        resolvePose(requested, available),
        { used: candidate, chain },
        `${requested} at chain index ${index}`,
      );
    });

    assert.equal(resolvePose(requested, {}), null);
    assert.equal(resolvePose(requested, { unrelated: {} }), null);
    assert.ok(Object.isFrozen(resolvePose(requested, { default: {} })!.chain));
  }
});

test('resolveV2Bundle resolves whitebox across the full library with zero warnings', () => {
  const resolved = resolveV2Bundle(createHumanoid64WhiteboxBundle());
  assert.deepEqual(resolved.warnings, []);
  assert.ok(resolved.poseFallbacks.length > 0);
  assert.ok(resolved.poseFallbacks.every((entry) => entry.source === 'exact'));
  assert.deepEqual(Object.keys(resolved.actions), [...PRESET_ACTION_IDS]);
  for (const id of PRESET_ACTION_IDS) {
    const action = resolved.actions[id];
    const source = ACTION_LIBRARY[id];
    assert.equal(action.preset, true);
    assert.equal(action.id, id);
    assert.equal(action.name, source.name);
    assert.equal(action.loop, source.loop);
    assert.equal(action.frames.length, source.frames.length);
    action.frames.forEach((frame, index) => {
      assert.equal(frame.durationMs, source.frames[index].durationMs);
      assert.deepEqual(frame.layers, source.frames[index].layers);
      assert.ok(frame.resolvedLayers);
      assert.equal(Object.keys(frame.resolvedLayers).length, 9);
    });
    assert.ok(Array.isArray(action.poseCoverage));
  }
  assert.equal(Object.keys(resolved.actions.idle.poseCoverage[0] ?? {}).length, 0);
  assert.ok(resolved.actions.walk.poseCoverage.length > 0);
  assertDeepFrozen(resolved.bundle);
  assertDeepFrozen(resolved.actions);
  assertDeepFrozen(resolved.poseFallbacks);
  assertDeepFrozen(resolved.warnings);
  assert.equal(resolved.base, HUMANOID_64_BASE);
});

test('resolveV2Bundle clones the bundle and preserves action order and timing', () => {
  const input = minimalBundle();
  const snapshot = JSON.parse(JSON.stringify(input));
  const resolved = resolveV2Bundle(input as unknown as V2Bundle);

  assert.deepEqual(JSON.parse(JSON.stringify(resolved.bundle)), snapshot);
  assert.notEqual(resolved.bundle, input);
  (input.palette as Record<string, unknown>).outline = 'sel_out_unified';
  input.id = 'mutated';
  assert.equal(resolved.bundle.id, 'hero');
  assert.equal(resolved.bundle.palette.outline, 'classic_ink');
  assert.deepEqual(Object.keys(resolved.actions), [...PRESET_ACTION_IDS]);
});

test('explicit-only per-layer pose resolution warns only on non-default variants', () => {
  const bundle = minimalBundle();
  bundle.palette = {
    ramps: { steel: ['#111111', '#222222', '#333333'] },
    slotRamps: { cape: 'steel', head: 'steel' },
    outline: 'classic_ink',
    ink: '#000000',
  };
  const raster = { default: { grid: ['1'], anchor: [0, 0] } };
  bundle.parts = {
    cape: { id: 'cape', slot: 'cape', raster },
    head: { id: 'head', slot: 'head', raster },
  };
  bundle.equipment = { cape: 'cape' };

  const presetResolved = resolveV2Bundle(bundle as unknown as V2Bundle);
  const capeWarnings = presetResolved.warnings.filter((warning) => warning.path.startsWith('/parts/cape/'));
  assert.deepEqual(capeWarnings.map((warning) => warning.path), [
    '/parts/cape/raster/poses/walk_a',
    '/parts/cape/raster/poses/walk_b',
  ]);
  assert.ok(capeWarnings.every((warning) => warning.code === 'V2_POSE_MISSING' && warning.severity === 'warning'));
  assert.deepEqual(capeWarnings[0].details, {
    slot: 'cape',
    partId: 'cape',
    requested: 'walk_a',
    resolved: 'default',
    source: 'part',
  });
  assert.equal(
    presetResolved.warnings.some((warning) => warning.path.startsWith('/parts/head/')),
    false,
    'supplied head override is never checked by default-preset layers',
  );

  (bundle.palette as { slotRamps: Record<string, string> }).slotRamps.bust = 'steel';
  bundle.parts = { ...(bundle.parts as Record<string, unknown>), bust: { id: 'bust', slot: 'bust', raster } };
  bundle.actionExtensions = [
    extension({
      frames: [
        { durationMs: 100, layers: { bust: { variant: 'follow' } } },
        { durationMs: 100, layers: { bust: { variant: 'default' } } },
      ],
    }),
  ];
  const resolved = resolveV2Bundle(bundle as unknown as V2Bundle);
  const followWarning = resolved.warnings.find((warning) => warning.path === '/parts/bust/raster/poses/follow');
  assert.ok(followWarning);
  assert.deepEqual(followWarning.details, {
    slot: 'bust',
    partId: 'bust',
    requested: 'follow',
    resolved: 'default',
    source: 'part',
  });
  assert.deepEqual(resolved.actions.custom_ext.poseCoverage, [{
    requested: 'follow',
    resolved: 'default',
    source: 'part',
    partIds: ['bust'],
  }]);
  assert.ok(resolved.poseFallbacks.some(
    (entry) => entry.requested === 'follow' && entry.used === 'default' && entry.source === 'part',
  ));
});

test('pose coverage entries are sorted by requested pose, resolved pose and source', () => {
  const bundle = minimalBundle();
  const raster = { default: { grid: ['1'], anchor: [0, 0] } };
  bundle.palette = {
    ramps: { steel: ['#111111', '#222222', '#333333'] },
    slotRamps: { bust: 'steel' },
    outline: 'classic_ink',
    ink: '#000000',
  };
  bundle.parts = { bust: { id: 'bust', slot: 'bust', raster } };
  bundle.actionExtensions = [extension({
    frames: [
      {
        durationMs: 100,
        layers: {
          arms: { variant: 'strike' },
          legs: { variant: 'walk_a' },
        },
      },
      { durationMs: 100, layers: { bust: { variant: 'follow' } } },
    ],
  })];
  const resolved = resolveV2Bundle(bundle as unknown as V2Bundle);
  assert.deepEqual(resolved.actions.custom_ext.poseCoverage, [
    { requested: 'walk_a', resolved: 'walk_a', source: 'exact', partIds: ['legs'] },
    { requested: 'strike', resolved: 'strike', source: 'exact', partIds: ['arms'] },
    { requested: 'follow', resolved: 'default', source: 'part', partIds: ['bust'] },
  ]);
  assert.ok(resolved.warnings.some((warning) =>
    warning.path === '/parts/bust/raster/poses/follow' && warning.details?.source === 'part'));
});

test('hidden layers suppress placement, pose checks and warnings', () => {
  const bundle = minimalBundle();
  bundle.actionExtensions = [extension({
    frames: [
      { durationMs: 100, layers: { arms: { variant: 'strike', hidden: true } } },
      { durationMs: 100, layers: { legs: { variant: 'walk_a', hidden: true } } },
    ],
  })];
  const resolved = resolveV2Bundle(bundle as unknown as V2Bundle);
  assert.deepEqual(resolved.warnings, []);
  assert.deepEqual(resolved.actions.custom_ext.poseCoverage, []);
});

test('bust layer inherits torso dx/dy only when its transform is absent', () => {
  const bundle = minimalBundle();
  bundle.actionExtensions = [extension({
    frames: [
      { durationMs: 100, layers: { torso: { dx: 2, dy: -1 } } },
      { durationMs: 100, layers: { torso: { dx: 2, dy: -1 }, bust: { variant: 'follow' } } },
      { durationMs: 100, layers: { torso: { dx: 2, dy: -1, hidden: true } } },
    ],
  })];
  const resolved = resolveV2Bundle(bundle as unknown as V2Bundle);
  const [first, second, third] = resolved.actions.custom_ext.frames;
  assert.deepEqual(first.resolvedLayers.bust, {
    dx: 2,
    dy: -1,
    variant: 'default',
    hidden: false,
    partOverride: null,
  });
  assert.deepEqual(first.resolvedLayers.torso, {
    dx: 2,
    dy: -1,
    variant: 'default',
    hidden: false,
    partOverride: null,
  });
  assert.deepEqual(second.resolvedLayers.bust, {
    dx: 0,
    dy: 0,
    variant: 'follow',
    hidden: false,
    partOverride: null,
  });
  assert.equal(third.resolvedLayers.torso.hidden, true);
  assert.equal(third.resolvedLayers.bust.hidden, false);
  assert.equal(third.resolvedLayers.bust.dx, 2);
});

test('extension layers scope skips unselected layers', () => {
  const bundle = minimalBundle();
  bundle.actionExtensions = [extension({
    layers: ['legs'],
    frames: [{ durationMs: 100, layers: { legs: { variant: 'walk_a' } } }],
  })];
  const resolved = resolveV2Bundle(bundle as unknown as V2Bundle);
  assert.deepEqual(resolved.warnings, []);
  assert.deepEqual(resolved.actions.custom_ext.poseCoverage, [
    { requested: 'walk_a', resolved: 'walk_a', source: 'exact', partIds: ['legs'] },
  ]);
});

test('attackOnly weapon parts render only for attack actions with a non-default weapon variant', () => {
  const bundle = withPart('weapon', {
    id: 'blade',
    slot: 'weapon',
    attackOnly: true,
    raster: { default: { grid: ['1'], anchor: [0, 0] } },
  });
  const resolved = resolveV2Bundle(bundle as unknown as V2Bundle);
  const weaponWarnings = resolved.warnings.filter((warning) => warning.path.startsWith('/parts/weapon/'));
  assert.ok(weaponWarnings.length > 0);
  assert.ok(weaponWarnings.some((warning) => warning.path === '/parts/weapon/raster/poses/back_swing'));
  assert.equal(
    weaponWarnings.some((warning) => warning.path === '/parts/weapon/raster/poses/idle_a'),
    false,
    'non-attack idle weapon pose never checks attackOnly weapon',
  );

  const defaultVariantExtension = {
    ...bundle,
    actionExtensions: [extension({ layers: ['weapon'], frames: [{ durationMs: 100, layers: { weapon: {} } }] })],
  };
  const defaultResolved = resolveV2Bundle(defaultVariantExtension as unknown as V2Bundle);
  assert.equal(defaultResolved.actions.custom_ext.poseCoverage.length, 0);

  const variantExtension = {
    ...bundle,
    actionExtensions: [extension({
      layers: ['weapon'],
      frames: [{ durationMs: 100, layers: { weapon: { variant: 'guard_low' } } }],
    })],
  };
  const variantResolved = resolveV2Bundle(variantExtension as unknown as V2Bundle);
  assert.ok(variantResolved.warnings.some(
    (warning) => warning.path === '/parts/weapon/raster/poses/guard_low',
  ));
});

test('helmet hidesHair head layer resolves default frames and rejects explicit head variants', () => {
  const raster = { default: { grid: ['1'], anchor: [0, 0] } };
  const bundle = minimalBundle();
  bundle.palette = {
    ramps: { steel: ['#111111', '#222222', '#333333'] },
    slotRamps: { helmet: 'steel', hair: 'steel' },
    outline: 'classic_ink',
    ink: '#000000',
  };
  bundle.parts = {
    helmet: { id: 'helm', slot: 'helmet', hidesHair: true, raster },
    hair: { id: 'locks', slot: 'hair', raster },
  };
  bundle.equipment = { helmet: 'helm', hair: 'locks' };
  bundle.actionExtensions = [extension({
    layers: ['head'],
    frames: [{ durationMs: 100, layers: { head: {} } }],
  })];
  const resolved = resolveV2Bundle(bundle as unknown as V2Bundle);
  assert.deepEqual(resolved.warnings, []);
  assert.deepEqual(resolved.actions.custom_ext.poseCoverage, []);

  const hidden = resolveV2Bundle(bundle as unknown as V2Bundle, ACTION_LIBRARY, { hideEquipment: true });
  assert.deepEqual(hidden.warnings, []);

  const invalid = minimalBundle();
  invalid.actionExtensions = [extension({
    layers: ['head'],
    frames: [{ durationMs: 100, layers: { head: { variant: 'walk_a' } } }],
  })];
  assert.throws(
    () => resolveV2Bundle(invalid as unknown as V2Bundle),
    (error: unknown) => error instanceof V2ValidationError &&
      error.issues.some((issue) => issue.code === 'V2_ACTION_INVALID' &&
        issue.path === '/actionExtensions/0/frames/0/layers/head/variant'),
  );
});

test('VFX layer resolves bundle vfxParts first, then GENERIC_VFX_LIBRARY, with noOutline fallback', () => {
  const bundle = minimalBundle();
  bundle.actionExtensions = [extension({
    layers: ['vfx'],
    frames: [
      { durationMs: 100, layers: { vfx: { partOverride: 'vfx_slash_arc' } } },
      { durationMs: 100, layers: { vfx: { partOverride: 'vfx_roll_ball', variant: 'walk_a' } } },
      { durationMs: 100, layers: { vfx: { partOverride: null } } },
    ],
  })];
  const resolved = resolveV2Bundle(bundle as unknown as V2Bundle);
  assert.deepEqual(resolved.warnings, []);
  assert.deepEqual(resolved.actions.custom_ext.poseCoverage, [{
    requested: 'walk_a',
    resolved: 'walk_a',
    source: 'exact',
    partIds: ['vfx_roll_ball'],
  }]);
  const vfxFrame = resolved.actions.custom_ext.frames[1];
  assert.equal(vfxFrame.resolvedLayers.vfx.partOverride, 'vfx_roll_ball');

  const fallbackBundle = minimalBundle();
  fallbackBundle.actionExtensions = [extension({
    layers: ['vfx'],
    frames: [{ durationMs: 100, layers: { vfx: { partOverride: 'vfx_roll_ball', variant: 'windup' } } }],
  })];
  const fallbackResolved = resolveV2Bundle(fallbackBundle as unknown as V2Bundle);
  assert.deepEqual(fallbackResolved.warnings.map((warning) => warning.path), [
    '/vfxLibrary/vfx_roll_ball/raster/poses/windup',
  ]);
  assert.deepEqual(fallbackResolved.warnings[0].details, {
    slot: 'vfx',
    partId: 'vfx_roll_ball',
    requested: 'windup',
    resolved: 'default',
    source: 'base',
  });

  const customBundle = minimalBundle();
  customBundle.palette = {
    ramps: {},
    slotRamps: {},
    vfxRamps: { vfx_slash_arc: 'vfx' },
    outline: 'classic_ink',
    ink: '#000000',
  };
  customBundle.vfxParts = {
    vfx_slash_arc: {
      id: 'vfx_slash_arc',
      slot: 'vfx',
      vfxId: 'vfx_slash_arc',
      noOutline: true,
      raster: { default: { grid: ['1'], anchor: [0, 0] } },
    },
  };
  customBundle.vfx = { vfx_slash_arc: 'vfx_slash_arc' };
  customBundle.actionExtensions = [extension({
    layers: ['vfx'],
    frames: [{ durationMs: 100, layers: { vfx: { partOverride: 'vfx_slash_arc', variant: 'strike' } } }],
  })];
  const customResolved = resolveV2Bundle(customBundle as unknown as V2Bundle);
  assert.deepEqual(customResolved.warnings.map((warning) => warning.path), [
    '/vfxParts/vfx_slash_arc/raster/poses/strike',
  ]);
  assert.equal(customResolved.warnings[0].details?.source, 'part');

  const missing = minimalBundle();
  missing.actionExtensions = [extension({
    layers: ['vfx'],
    frames: [{ durationMs: 100, layers: { vfx: { partOverride: 'vfx_missing' } } }],
  })];
  assert.throws(
    () => resolveV2Bundle(missing as unknown as V2Bundle),
    (error: unknown) => error instanceof V2ValidationError &&
      error.issues.some((issue) => issue.code === 'V2_PART_UNRESOLVED' &&
        issue.path === '/frames/0/layers/vfx/partOverride'),
  );

  const hideEquipment = resolveV2Bundle(bundle as unknown as V2Bundle, ACTION_LIBRARY, { hideEquipment: true });
  assert.deepEqual(hideEquipment.warnings, []);
});

test('extension actions sort after presets and preserve timing and resolved layers', () => {
  const bundle = minimalBundle();
  bundle.actionExtensions = [
    extension({
      id: 'zeta_move',
      name: 'Zeta Move',
      loop: true,
      frames: [
        { durationMs: 120, layers: { legs: { dx: 2, dy: -1, variant: 'walk_a' } } },
        { durationMs: 80, layers: { legs: {} } },
      ],
    }),
    extension({
      id: 'alpha_move',
      name: 'Alpha Move',
      frames: [{ durationMs: 140, layers: { legs: { dx: -3, dy: 4, variant: 'walk_b' } } }],
    }),
  ];
  const resolved = resolveV2Bundle(bundle as unknown as V2Bundle);
  assert.deepEqual(
    Object.keys(resolved.actions),
    [...PRESET_ACTION_IDS, 'alpha_move', 'zeta_move'],
  );
  const zeta = resolved.actions.zeta_move;
  assert.equal(zeta.preset, false);
  assert.equal(zeta.name, 'Zeta Move');
  assert.equal(zeta.loop, true);
  assert.deepEqual(zeta.frames.map((frame) => frame.durationMs), [120, 80]);
  assert.deepEqual(zeta.frames.map((frame) => frame.layers), [
    { legs: { dx: 2, dy: -1, variant: 'walk_a' } },
    { legs: {} },
  ]);
});

test('library invariants L1-L6 reject injected defects', () => {
  const baseBundle = minimalBundle() as unknown as V2Bundle;
  const mutations: Array<[string, (library: Record<PresetActionId, PresetAction>) => void, string?]> = [
    ['missing preset', (library) => { delete (library as Record<string, unknown>).idle; }],
    ['extra key', (library) => { (library as Record<string, unknown>).extra = library.idle; }],
    ['mismatched id', (library) => { library.idle = { ...library.idle, id: 'walk' }; }],
    ['empty frames', (library) => { library.idle = { ...library.idle, frames: [] }; }],
    ['too many frames', (library) => {
      library.idle = { ...library.idle, frames: Array.from({ length: 257 }, () => ({ durationMs: 10, layers: {} })) };
    }],
    ['unknown layer', (library) => {
      library.idle = {
        ...library.idle,
        frames: [{ durationMs: 100, layers: { hat: {} } as unknown as ActionFrame['layers'] }],
      };
    }],
    ['duration zero', (library) => {
      library.idle = { ...library.idle, frames: [{ durationMs: 0, layers: {} }] };
    }],
    ['duration high', (library) => {
      library.idle = { ...library.idle, frames: [{ durationMs: 1001, layers: {} }] };
    }],
    ['duration fraction', (library) => {
      library.idle = { ...library.idle, frames: [{ durationMs: 1.5, layers: {} }] };
    }],
    ['dx high', (library) => {
      library.idle = { ...library.idle, frames: [{ durationMs: 100, layers: { head: { dx: 10 } } }] };
    }],
    ['dy low', (library) => {
      library.idle = { ...library.idle, frames: [{ durationMs: 100, layers: { head: { dy: -7 } } }] };
    }],
    ['unknown variant', (library) => {
      library.idle = {
        ...library.idle,
        frames: [{ durationMs: 100, layers: { cape: { variant: 'hover' as PoseVariant } } }],
      };
    }],
    ['unknown transform field', (library) => {
      library.idle = {
        ...library.idle,
        frames: [{ durationMs: 10, layers: { head: { flip: true } as unknown as ActionFrame['layers']['head'] } }],
      };
    }],
    ['retired frame flip field', (library) => {
      library.idle = {
        ...library.idle,
        frames: [{ durationMs: 10, layers: {}, flip: true } as unknown as ActionFrame],
      };
    }],
    ['non-vfx partOverride null', (library) => {
      library.idle = {
        ...library.idle,
        frames: [{
          durationMs: 10,
          layers: { torso: { partOverride: null } as unknown as ActionFrame['layers']['torso'] },
        }],
      };
    }],
    ['non-vfx partOverride string', (library) => {
      library.idle = {
        ...library.idle,
        frames: [{
          durationMs: 10,
          layers: { head: { partOverride: 'vfx_slash_arc' } as unknown as ActionFrame['layers']['head'] },
        }],
      };
    }],
    ['invalid vfx id', (library) => {
      library.idle = { ...library.idle, vfx: ['vfx_missing' as never] };
    }],
    ['L2 head variant', (library) => {
      library.idle = {
        ...library.idle,
        frames: [{ durationMs: 100, layers: { head: { variant: 'walk_a' } } }],
      };
    }],
    ['L2 legs variant', (library) => {
      library.idle = {
        ...library.idle,
        frames: [{ durationMs: 100, layers: { legs: { variant: 'windup' } } }],
      };
    }],
    ['L2 arms variant', (library) => {
      library.idle = {
        ...library.idle,
        frames: [{ durationMs: 100, layers: { arms: { variant: 'pass_a' } } }],
      };
    }],
    ['L2 bust variant', (library) => {
      library.idle = {
        ...library.idle,
        frames: [{ durationMs: 100, layers: { bust: { variant: 'windup' } } }],
      };
    }],
    ['L3 missing legs recovery', (library) => {
      library.idle = {
        ...library.idle,
        frames: [{ durationMs: 100, layers: { legs: { variant: 'walk_a' } } }],
      };
    }],
    ['L4 vfx override not declared', (library) => {
      const frames = library.attack_sword_2.frames.map((frame, index) =>
        index === 0
          ? { ...frame, layers: { ...frame.layers, vfx: { partOverride: 'vfx_slash_arc' } } }
          : frame);
      library.attack_sword_2 = { ...library.attack_sword_2, frames };
    }, '/frames/0/layers/vfx/partOverride'],
    ['L4 vfx override unknown generic id', (library) => {
      const frames = library.attack_sword_2.frames.map((frame, index) =>
        index === 0
          ? { ...frame, layers: { ...frame.layers, vfx: { partOverride: 'vfx_missing' } } }
          : frame);
      library.attack_sword_2 = { ...library.attack_sword_2, frames };
    }, '/frames/0/layers/vfx/partOverride'],
    ['L4 generic vfx never used', (library) => {
      const frames = library.walk_exhausted.frames.map((frame) => {
        const layers = { ...frame.layers };
        delete layers.vfx;
        return { ...frame, layers };
      });
      library.walk_exhausted = { ...library.walk_exhausted, frames };
    }],
    ['L5 attack without weapon variant', (library) => {
      const frames = library.attack.frames.map((frame) => {
        const weapon = frame.layers.weapon ? { ...frame.layers.weapon } : undefined;
        if (weapon) delete weapon.variant;
        return { ...frame, layers: { ...frame.layers, weapon: weapon ?? {} } };
      });
      library.attack = { ...library.attack, frames };
    }],
    ['L6 duplicate choreography', (library) => {
      library.walk = { ...library.walk, frames: JSON.parse(JSON.stringify(library.idle.frames)) };
    }],
  ];
  for (const [label, mutate, path] of mutations) {
    const library = cloneLibrary();
    mutate(library);
    assertThrowsActionInvalid(() => resolveV2Bundle(baseBundle, library), label, path);
  }
  assertThrowsActionInvalid(() => resolveV2Bundle(baseBundle, {} as Record<PresetActionId, PresetAction>));
  assertThrowsActionInvalid(() => resolveV2Bundle(baseBundle, [] as unknown as Record<PresetActionId, PresetAction>));

  const runLibrary = cloneLibrary();
  runLibrary.run = {
    ...runLibrary.run,
    frames: runLibrary.run.frames.map((frame) => ({
      ...frame,
      layers: { ...frame.layers, legs: { variant: 'pass_a' } },
    })),
  };
  assert.doesNotThrow(() => resolveV2Bundle(baseBundle, runLibrary));

  assert.deepEqual(cloneLibrary(), ACTION_LIBRARY);
});

test('injected preset libraries reject retired frame fields and non-vfx partOverride', () => {
  const baseBundle = minimalBundle() as unknown as V2Bundle;
  const withFrame = (frame: Record<string, unknown>) => {
    const library = cloneLibrary();
    library.idle = { ...library.idle, frames: [frame as unknown as ActionFrame] };
    return library;
  };
  assertThrowsActionInvalid(
    () => resolveV2Bundle(baseBundle, withFrame({ durationMs: 100, layers: {}, flip: true })),
    'frame flip',
  );
  assertThrowsActionInvalid(
    () => resolveV2Bundle(baseBundle, withFrame({ durationMs: 100, layers: { torso: { partOverride: null } } })),
    'non-vfx partOverride null',
  );
  assertThrowsActionInvalid(
    () => resolveV2Bundle(baseBundle, withFrame({ durationMs: 100, layers: { head: { partOverride: 'vfx_slash_arc' } } })),
    'non-vfx partOverride string',
  );
});

test('extension frames enforce the layer variant whitelist during resolution', () => {
  const bundle = minimalBundle();
  bundle.actionExtensions = [extension({
    frames: [{ durationMs: 100, layers: { head: { variant: 'thrust' } } }],
  })];
  assert.throws(
    () => resolveV2Bundle(bundle as unknown as V2Bundle),
    (error: unknown) => {
      assert.ok(error instanceof V2ValidationError);
      assert.ok(error.issues.some((entry) =>
        entry.code === 'V2_ACTION_INVALID' && entry.path === '/actionExtensions/0/frames/0/layers/head/variant'));
      return true;
    },
  );
});

test('library iteration follows PRESET_ACTION_IDS rather than object insertion order', () => {
  const source = cloneLibrary();
  const reversed = {} as Record<PresetActionId, PresetAction>;
  for (const id of [...PRESET_ACTION_IDS].reverse()) reversed[id] = source[id];
  const resolved = resolveV2Bundle(minimalBundle() as unknown as V2Bundle, reversed);
  assert.deepEqual(Object.keys(resolved.actions), [...PRESET_ACTION_IDS]);
});

test('resolveV2Bundle rejects invalid bundles and leaves global constants untouched', () => {
  const invalid = minimalBundle();
  invalid.actionLib = '1.0.0';
  assert.throws(
    () => resolveV2Bundle(invalid as unknown as V2Bundle),
    (error: unknown) => error instanceof V2ValidationError &&
      error.issues.some((entry) => entry.code === 'V2_ACTIONLIB_UNSUPPORTED'),
  );

  const before = JSON.stringify({
    base: HUMANOID_64_BASE,
    library: ACTION_LIBRARY,
    vfxIds: GENERIC_VFX_IDS,
    presets: PRESET_ACTION_IDS,
  });
  resolveV2Bundle(minimalBundle() as unknown as V2Bundle);
  resolveV2Bundle(minimalBundle() as unknown as V2Bundle);
  const after = JSON.stringify({
    base: HUMANOID_64_BASE,
    library: ACTION_LIBRARY,
    vfxIds: GENERIC_VFX_IDS,
    presets: PRESET_ACTION_IDS,
  });
  assert.equal(after, before);
  assertDeepFrozen(HUMANOID_64_BASE);
  assertDeepFrozen(ACTION_LIBRARY);
});
