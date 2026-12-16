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
  resolvePose,
  resolveV2Bundle,
  type ActionExtension,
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

function simpleLibrary(): Record<PresetActionId, PresetAction> {
  const library = {} as Record<PresetActionId, PresetAction>;
  for (const id of PRESET_ACTION_IDS) {
    library[id] = {
      id,
      name: `Simple ${id}`,
      loop: false,
      tags: [],
      vfx: [],
      frames: [{ pose: 'default', durationMs: 100, dx: 0, dy: 0 }],
    };
  }
  return library;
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
    frames: [{ pose: 'thrust', durationMs: 100 }],
    ...overrides,
  };
}

function assertThrowsActionInvalid(fn: () => unknown, label = ''): void {
  assert.throws(fn, (error: unknown) => {
    assert.ok(error instanceof V2ValidationError, label);
    assert.ok(
      error.issues.some((entry) => entry.code === 'V2_ACTION_INVALID' && entry.path === '/actions'),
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

test('every fallback row resolves per part through resolveV2Bundle', () => {
  for (const requested of POSE_VARIANTS) {
    const chain = EXPECTED_CHAINS[requested];
    const bundle = minimalBundle();
    bundle.palette = {
      ramps: { steel: ['#111111'] },
      slotRamps: { head: 'steel' },
      outline: 'classic_ink',
      ink: '#000000',
    };
    const raster = { grid: ['1'], anchor: [0, 0] };
    const poses: Record<string, { grid: string[]; anchor: number[] }> = {};
    if (chain.length > 1) poses[chain[1]] = { grid: ['1'], anchor: [0, 0] };
    bundle.parts = {
      head: {
        id: 'head',
        slot: 'head',
        raster: { default: raster, ...(Object.keys(poses).length > 0 ? { poses } : {}) },
      },
    };
    const library = simpleLibrary();
    library.idle = {
      ...library.idle,
      frames: requested === 'default'
        ? [{ pose: 'default', durationMs: 100, dx: 0, dy: 0 }]
        : [
          { pose: requested, durationMs: 100, dx: 0, dy: 0 },
          { pose: 'default', durationMs: 100, dx: 0, dy: 0 },
        ],
    };
    const resolved = resolveV2Bundle(bundle as unknown as V2Bundle, library);
    const expected = chain.length > 1
      ? { requested, used: chain[1], chain, source: 'part' as const }
      : { requested, used: 'default' as const, chain, source: 'exact' as const };
    assert.ok(
      resolved.poseFallbacks.some((entry) =>
        entry.requested === expected.requested &&
        entry.used === expected.used &&
        entry.source === expected.source &&
        entry.chain.join('>') === expected.chain.join('>')),
      `${requested} per-part fallback`,
    );
    const headWarning = resolved.warnings.find(
      (warning) => warning.path === `/parts/head/raster/poses/${requested}`,
    );
    if (chain.length > 1) {
      assert.ok(headWarning, `${requested} must warn for supplied head`);
      assert.equal(headWarning.code, 'V2_POSE_MISSING');
    } else {
      assert.equal(headWarning, undefined);
    }
    assert.equal(resolved.actions.idle.frames[0].pose, requested);
  }
});

test('resolveV2Bundle resolves minimal valid bundle into immutable clone and stable action order', () => {
  const input = minimalBundle();
  const snapshot = JSON.parse(JSON.stringify(input));
  const resolved = resolveV2Bundle(input as unknown as V2Bundle);

  assert.deepEqual(JSON.parse(JSON.stringify(resolved.bundle)), snapshot);
  assert.notEqual(resolved.bundle, input);
  assertDeepFrozen(resolved.bundle);
  assertDeepFrozen(resolved.actions);
  assertDeepFrozen(resolved.poseFallbacks);
  assertDeepFrozen(resolved.warnings);
  assert.equal(resolved.base, HUMANOID_64_BASE);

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
      const expected = source.frames[index];
      assert.equal(frame.pose, expected.pose);
      assert.equal(frame.durationMs, expected.durationMs);
      assert.equal(frame.dx, expected.dx);
      assert.equal(frame.dy, expected.dy);
      assert.equal(frame.requestedPose, expected.pose);
    });
  }

  const idle = resolved.actions.idle;
  const defaultFrame = idle.frames.find((frame) => frame.pose === 'default')!;
  assert.deepEqual(defaultFrame.poseFallback, {
    requested: 'default',
    used: 'default',
    chain: ['default'],
    source: 'exact',
  });
  const idleAFrame = idle.frames.find((frame) => frame.pose === 'idle_a')!;
  assert.equal(idleAFrame.requestedPose, 'idle_a');
  assert.deepEqual(idleAFrame.poseFallback, {
    requested: 'idle_a',
    used: 'default',
    chain: ['idle_a', 'idle_b', 'default'],
    source: 'base',
  });

  const swordFrame = resolved.actions.attack_sword_2.frames.find((frame) => frame.pose === 'thrust')!;
  assert.deepEqual(swordFrame.poseFallback, {
    requested: 'thrust',
    used: 'default',
    chain: ['thrust', 'strike', 'default'],
    source: 'base',
  });

  (input.palette as Record<string, unknown>).outline = 'sel_out_unified';
  input.id = 'mutated';
  assert.equal(resolved.bundle.id, 'hero');
  assert.equal(resolved.bundle.palette.outline, 'classic_ink');
});

test('per-part pose fallback resolves exact, chain, default and base sources independently', () => {
  const bundle = minimalBundle();
  bundle.palette = {
    ramps: { steel: ['#111111', '#222222'] },
    slotRamps: { head: 'steel', arms: 'steel', chest: 'steel' },
    outline: 'classic_ink',
    ink: '#000000',
  };
  const raster = (grid: string[], anchor: [number, number]) => ({ grid, anchor });
  bundle.parts = {
    head: {
      id: 'head',
      slot: 'head',
      raster: {
        default: raster(['1'], [0, 0]),
        poses: { thrust: raster(['2'], [0, 0]) },
      },
    },
    arms: {
      id: 'arms',
      slot: 'arms',
      raster: { default: raster(['1'], [0, 0]) },
    },
    chest: {
      id: 'chest-plate',
      slot: 'chest',
      raster: {
        default: raster(['1'], [0, 0]),
        poses: { strike: raster(['1'], [0, 0]) },
      },
    },
  };
  bundle.equipment = { chest: 'chest-plate' };
  bundle.actionExtensions = [extension()];

  const resolved = resolveV2Bundle(bundle as unknown as V2Bundle, simpleLibrary());
  const extensionAction = resolved.actions.custom_ext;
  assert.equal(extensionAction.preset, false);
  assert.equal(extensionAction.frames[0].requestedPose, 'thrust');
  assert.equal(extensionAction.frames[0].pose, 'thrust');
  assert.deepEqual(extensionAction.frames[0].poseFallback, {
    requested: 'thrust',
    used: 'default',
    chain: ['thrust', 'strike', 'default'],
    source: 'base',
  });

  assert.deepEqual(resolved.warnings.map((warning) => warning.path), [
    '/base/bodyParts/bust/raster/poses/thrust',
    '/base/bodyParts/legs/raster/poses/thrust',
    '/base/bodyParts/torso/raster/poses/thrust',
    '/parts/arms/raster/poses/thrust',
    '/parts/chest/raster/poses/thrust',
  ]);
  assert.ok(resolved.warnings.every(
    (warning) => warning.code === 'V2_POSE_MISSING' && warning.severity === 'warning',
  ));

  const thrustFallbacks = resolved.poseFallbacks.filter((entry) => entry.requested === 'thrust');
  assert.deepEqual(thrustFallbacks, [
    { requested: 'thrust', used: 'default', chain: ['thrust', 'strike', 'default'], source: 'base' },
    { requested: 'thrust', used: 'default', chain: ['thrust', 'strike', 'default'], source: 'part' },
    { requested: 'thrust', used: 'strike', chain: ['thrust', 'strike', 'default'], source: 'part' },
    { requested: 'thrust', used: 'thrust', chain: ['thrust', 'strike', 'default'], source: 'exact' },
  ]);
  assert.equal(
    new Set(resolved.poseFallbacks.map((entry) => `${entry.requested}|${entry.used}|${entry.source}`)).size,
    resolved.poseFallbacks.length,
  );
  assert.deepEqual(resolved.bundle.parts.head!.raster.default.anchor, [0, 0]);
  assert.deepEqual(resolved.bundle.parts.chest!.raster.default.grid, ['1']);
});

test('extension layers subset skips unselected layers without reordering locked groups', () => {
  const bundle = minimalBundle();
  bundle.palette = {
    ramps: { steel: ['#111111'] },
    slotRamps: { head: 'steel', chest: 'steel' },
    outline: 'classic_ink',
    ink: '#000000',
  };
  bundle.parts = {
    head: {
      id: 'head',
      slot: 'head',
      raster: {
        default: { grid: ['1'], anchor: [0, 0] },
        poses: { thrust: { grid: ['1'], anchor: [0, 0] } },
      },
    },
    chest: {
      id: 'chest-plate',
      slot: 'chest',
      raster: { default: { grid: ['1'], anchor: [0, 0] } },
    },
  };
  bundle.equipment = { chest: 'chest-plate' };
  bundle.actionExtensions = [extension({ layers: ['torso'] })];

  const resolved = resolveV2Bundle(bundle as unknown as V2Bundle, simpleLibrary());
  assert.deepEqual(resolved.warnings.map((warning) => warning.path), [
    '/base/bodyParts/torso/raster/poses/thrust',
    '/parts/chest/raster/poses/thrust',
  ]);
  assert.deepEqual(
    resolved.poseFallbacks.map((entry) => `${entry.requested}|${entry.used}|${entry.source}`),
    ['default|default|exact', 'thrust|default|base', 'thrust|default|part'],
  );
});

test('attackOnly weapon resolution follows library tags while every extension counts as attack', () => {
  const bundle = minimalBundle();
  bundle.palette = {
    ramps: { steel: ['#111111'] },
    slotRamps: { weapon: 'steel' },
    outline: 'classic_ink',
    ink: '#000000',
  };
  bundle.parts = {
    weapon: {
      id: 'blade',
      slot: 'weapon',
      attackOnly: true,
      raster: { default: { grid: ['1'], anchor: [0, 0] } },
    },
  };
  bundle.equipment = { weapon: 'blade' };

  const idleLibrary = simpleLibrary();
  idleLibrary.idle = {
    ...idleLibrary.idle,
    frames: [{ pose: 'thrust', durationMs: 100 }, { pose: 'default', durationMs: 100 }],
  };
  const idleOnly = resolveV2Bundle(bundle as unknown as V2Bundle, idleLibrary);
  assert.equal(
    idleOnly.warnings.some((warning) => warning.path.startsWith('/parts/weapon/')),
    false,
  );

  const attackLibrary = simpleLibrary();
  attackLibrary.attack = {
    ...attackLibrary.attack,
    tags: ['attack'],
    frames: [{ pose: 'thrust', durationMs: 100 }, { pose: 'default', durationMs: 100 }],
  };
  const attackOnly = resolveV2Bundle(bundle as unknown as V2Bundle, attackLibrary);
  assert.ok(attackOnly.warnings.some(
    (warning) => warning.path === '/parts/weapon/raster/poses/thrust',
  ));

  const withExtension = { ...bundle, actionExtensions: [extension()] };
  const extensionAttack = resolveV2Bundle(withExtension as unknown as V2Bundle, idleLibrary);
  assert.ok(extensionAttack.warnings.some(
    (warning) => warning.path === '/parts/weapon/raster/poses/thrust',
  ));
});

test('VFX parts resolve per-part rasters and fallback warnings through vfxRamps', () => {
  const bundle = minimalBundle();
  bundle.palette = {
    ramps: { ember: ['#ff5500'] },
    slotRamps: {},
    vfxRamps: { vfx_slash_arc: 'ember' },
    outline: 'sel_out_unified',
    ink: '#000000',
  };
  bundle.vfxParts = {
    spark: {
      id: 'spark',
      slot: 'vfx',
      vfxId: 'vfx_slash_arc',
      raster: { default: { grid: ['1'], anchor: [0, 0] } },
    },
  };
  bundle.vfx = { vfx_slash_arc: 'spark' };
  bundle.actionExtensions = [extension()];

  const resolved = resolveV2Bundle(bundle as unknown as V2Bundle, simpleLibrary());
  assert.ok(resolved.warnings.some(
    (warning) => warning.path === '/vfxParts/spark/raster/poses/thrust',
  ));
  assert.ok(resolved.poseFallbacks.some(
    (entry) => entry.requested === 'thrust' && entry.used === 'default' && entry.source === 'part',
  ));

  bundle.actionExtensions = [extension({ layers: ['cape'] })];
  const noVfxLayer = resolveV2Bundle(bundle as unknown as V2Bundle, simpleLibrary());
  assert.equal(
    noVfxLayer.warnings.some((warning) => warning.path.startsWith('/vfxParts/')),
    false,
  );
});

test('extension actions sort after presets and preserve timing, offsets and flip flags', () => {
  const bundle = minimalBundle();
  bundle.actionExtensions = [
    extension({
      id: 'zeta_move',
      name: 'Zeta Move',
      loop: true,
      frames: [
        { pose: 'walk_a', durationMs: 120, dx: 2, dy: -1, flip: true },
        { pose: 'default', durationMs: 80, dx: 2, dy: -1 },
      ],
    }),
    extension({
      id: 'alpha_move',
      name: 'Alpha Move',
      frames: [{ pose: 'walk_b', durationMs: 140, dx: -3, dy: 4 }],
    }),
  ];
  const resolved = resolveV2Bundle(bundle as unknown as V2Bundle, simpleLibrary());
  assert.deepEqual(
    Object.keys(resolved.actions),
    [...PRESET_ACTION_IDS, 'alpha_move', 'zeta_move'],
  );
  const zeta = resolved.actions.zeta_move;
  assert.equal(zeta.preset, false);
  assert.equal(zeta.name, 'Zeta Move');
  assert.equal(zeta.loop, true);
  assert.deepEqual(
    zeta.frames.map(({ requestedPose: _requested, poseFallback: _fallback, ...frame }) => frame),
    [
      { pose: 'walk_a', durationMs: 120, dx: 2, dy: -1, flip: true },
      { pose: 'default', durationMs: 80, dx: 2, dy: -1 },
    ],
  );
  assert.equal(resolved.actions.alpha_move.frames[0].requestedPose, 'walk_b');
});

test('injected library defects fail V2_ACTION_INVALID at /actions', () => {
  const baseBundle = minimalBundle() as unknown as V2Bundle;
  const mutations: Array<[string, (library: Record<PresetActionId, PresetAction>) => void]> = [
    ['missing preset', (library) => { delete (library as Record<string, unknown>).idle; }],
    ['extra key', (library) => { (library as Record<string, unknown>).extra = library.idle; }],
    ['mismatched id', (library) => { library.idle = { ...library.idle, id: 'walk' }; }],
    ['empty frames', (library) => {
      library.idle = { ...library.idle, frames: [] };
    }],
    ['missing default frame', (library) => {
      library.idle = { ...library.idle, frames: library.idle.frames.filter((frame) => frame.pose !== 'default') };
    }],
    ['unknown pose', (library) => {
      library.idle = { ...library.idle, frames: [{ pose: 'hover' as PoseVariant, durationMs: 100 }] };
    }],
    ['duration zero', (library) => {
      library.idle = { ...library.idle, frames: [{ pose: 'default', durationMs: 0 }] };
    }],
    ['duration high', (library) => {
      library.idle = { ...library.idle, frames: [{ pose: 'default', durationMs: 1001 }] };
    }],
    ['duration fraction', (library) => {
      library.idle = { ...library.idle, frames: [{ pose: 'default', durationMs: 1.5 }] };
    }],
    ['duration NaN', (library) => {
      library.idle = { ...library.idle, frames: [{ pose: 'default', durationMs: Number.NaN }] };
    }],
    ['dx high', (library) => {
      library.idle = { ...library.idle, frames: [{ pose: 'default', durationMs: 100, dx: 10 }] };
    }],
    ['dx low', (library) => {
      library.idle = { ...library.idle, frames: [{ pose: 'default', durationMs: 100, dx: -21 }] };
    }],
    ['dy high', (library) => {
      library.idle = { ...library.idle, frames: [{ pose: 'default', durationMs: 100, dy: 11 }] };
    }],
    ['dy low', (library) => {
      library.idle = { ...library.idle, frames: [{ pose: 'default', durationMs: 100, dy: -7 }] };
    }],
    ['invalid vfx', (library) => {
      library.idle = { ...library.idle, vfx: ['vfx_missing' as never] };
    }],
  ];
  for (const [label, mutate] of mutations) {
    const library = cloneLibrary();
    mutate(library);
    assertThrowsActionInvalid(() => resolveV2Bundle(baseBundle, library), label);
  }
  assertThrowsActionInvalid(() => resolveV2Bundle(baseBundle, {} as Record<PresetActionId, PresetAction>));
  assertThrowsActionInvalid(() => resolveV2Bundle(baseBundle, [] as unknown as Record<PresetActionId, PresetAction>));

  assert.deepEqual(cloneLibrary(), ACTION_LIBRARY);
});

test('preset VFX eligibility filters fallback participants without hiding rendered warnings', () => {
  const bundle = minimalBundle();
  bundle.palette = {
    ramps: { ember: ['#ffffff'] },
    slotRamps: {},
    vfxRamps: { vfx_skid_dust: 'ember' },
    outline: 'classic_ink',
    ink: '#000000',
  };
  bundle.vfxParts = {
    dust: {
      id: 'dust',
      slot: 'vfx',
      vfxId: 'vfx_skid_dust',
      raster: { default: { grid: ['1'], anchor: [0, 0] } },
    },
  };
  bundle.vfx = { vfx_skid_dust: 'dust' };

  const resolved = resolveV2Bundle(bundle as unknown as V2Bundle);
  const dustWarnings = resolved.warnings.filter((warning) =>
    warning.path.startsWith('/vfxParts/dust/'));
  assert.deepEqual(dustWarnings.map((warning) => warning.path), [
    '/vfxParts/dust/raster/poses/pass_b',
    '/vfxParts/dust/raster/poses/walk_a',
  ]);
  assert.equal(
    resolved.warnings.some((warning) => warning.path === '/vfxParts/dust/raster/poses/thrust'),
    false,
  );
  assert.equal(dustWarnings.every((warning) => warning.code === 'V2_POSE_MISSING'), true);

  const withExtension = { ...bundle, actionExtensions: [extension()] };
  const extensionResolved = resolveV2Bundle(withExtension as unknown as V2Bundle);
  assert.ok(extensionResolved.warnings.some(
    (warning) => warning.path === '/vfxParts/dust/raster/poses/thrust',
  ));
});

test('helmet hidesSlots hair occlusion filters hidden hair fallback participants', () => {
  const raster = { default: { grid: ['1'], anchor: [0, 0] } };
  const bundle = minimalBundle();
  bundle.palette = {
    ramps: { steel: ['#111111'] },
    slotRamps: { helmet: 'steel', hair: 'steel' },
    outline: 'classic_ink',
    ink: '#000000',
  };
  bundle.parts = {
    helmet: {
      id: 'helm',
      slot: 'helmet',
      hidesSlots: ['hair'],
      raster,
    },
    hair: { id: 'locks', slot: 'hair', raster },
  };
  bundle.equipment = { helmet: 'helm', hair: 'locks' };

  const hidden = resolveV2Bundle(bundle as unknown as V2Bundle);
  assert.equal(
    hidden.warnings.some((warning) => warning.path.startsWith('/parts/hair/')),
    false,
  );
  assert.ok(hidden.warnings.some(
    (warning) => warning.path === '/parts/helmet/raster/poses/thrust',
  ));

  const exposed = resolveV2Bundle({ ...bundle, equipment: { hair: 'locks' } } as unknown as V2Bundle);
  assert.ok(exposed.warnings.some(
    (warning) => warning.path === '/parts/hair/raster/poses/thrust',
  ));
});

test('resolveV2Bundle hides helmet-occluded hair by default and applies hideEquipment participant visibility', () => {
  const raster = { default: { grid: ['1'], anchor: [0, 0] } };
  const bundle = minimalBundle();
  bundle.palette = {
    ramps: { steel: ['#111111', '#222222'] },
    slotRamps: { head: 'steel', helmet: 'steel', hair: 'steel', chest: 'steel' },
    vfxRamps: { vfx_sprint_wind: 'steel' },
    outline: 'classic_ink',
    ink: '#000000',
  };
  bundle.parts = {
    head: {
      id: 'custom-head',
      slot: 'head',
      raster: { default: structuredClone(HUMANOID_64_BASE.bodyParts.head.raster.default) },
    },
    helmet: { id: 'helm', slot: 'helmet', hidesSlots: ['hair'], raster },
    hair: { id: 'locks', slot: 'hair', raster },
    chest: { id: 'plate', slot: 'chest', raster },
  };
  bundle.equipment = { helmet: 'helm', hair: 'locks', chest: 'plate' };
  bundle.vfxParts = {
    wind: { id: 'wind', slot: 'vfx', vfxId: 'vfx_sprint_wind', raster },
  };
  bundle.vfx = { vfx_sprint_wind: 'wind' };
  bundle.actionExtensions = [extension({
    id: 'probe',
    frames: [{ pose: 'thrust', durationMs: 100 }],
  })];

  const defaultResolved = resolveV2Bundle(bundle as unknown as V2Bundle, simpleLibrary());
  const defaultPaths = defaultResolved.warnings.map((warning) => warning.path);
  assert.equal(
    defaultPaths.some((path) => path.startsWith('/parts/hair/')),
    false,
    'helmet hidesSlots hair occlusion suppresses hair warnings with equipment visible',
  );
  for (const path of [
    '/parts/chest/raster/poses/thrust',
    '/parts/helmet/raster/poses/thrust',
    '/parts/head/raster/poses/thrust',
    '/vfxParts/wind/raster/poses/thrust',
  ]) {
    assert.ok(defaultPaths.includes(path), `default resolution warns for ${path}`);
  }
  assert.ok(defaultPaths.some((path) => path.startsWith('/base/bodyParts/')));

  const visibleHairBundle = structuredClone(bundle);
  visibleHairBundle.equipment = { hair: 'locks', chest: 'plate' };
  const visibleHair = resolveV2Bundle(visibleHairBundle as unknown as V2Bundle, simpleLibrary());
  assert.ok(
    visibleHair.warnings.some((warning) => warning.path === '/parts/hair/raster/poses/thrust'),
    'visible hair warnings remain when no helmet occludes them',
  );

  const hidden = resolveV2Bundle(bundle as unknown as V2Bundle, simpleLibrary(), { hideEquipment: true });
  const hiddenPaths = hidden.warnings.map((warning) => warning.path);
  for (const prefix of ['/parts/chest/', '/parts/helmet/', '/parts/hair/', '/vfxParts/wind/']) {
    assert.equal(
      hiddenPaths.some((path) => path.startsWith(prefix)),
      false,
      `hideEquipment resolution suppresses hidden participant warnings ${prefix}`,
    );
  }
  assert.ok(hiddenPaths.includes('/parts/head/raster/poses/thrust'), 'visible body override warning remains');
  assert.ok(hiddenPaths.some((path) => path.startsWith('/base/bodyParts/')), 'visible base body warnings remain');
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
  invalid.actionLib = '9.9.9';
  assert.throws(
    () => resolveV2Bundle(invalid as unknown as V2Bundle, simpleLibrary()),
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
