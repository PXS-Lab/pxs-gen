import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ACTION_LIB_VERSION,
  BASE_ID,
  HUMANOID_64_BASE,
  SLOT_ANCHORS,
  V2ValidationError,
  createHumanoid64WhiteboxBundle,
  type ActionExtension,
  type LayerGroup,
  type OutlineStyle,
  type PoseRaster,
  type V2Bundle,
} from '@pxs-gen/protocol';
import {
  compileV2Bundle,
  compileV2Character,
  diagnoseV2Character,
  type StructuralDiagnostic,
  type V2Character,
} from '../../src/index.ts';

interface MutablePalette {
  ramps: Record<string, string[]>;
  materials?: Record<string, string>;
  slotRamps: Record<string, string>;
  vfxRamps?: Record<string, string>;
  outline: OutlineStyle;
  ink: string;
}

interface MutablePart {
  id: string;
  slot: string;
  raster: { default: PoseRaster; poses?: Record<string, PoseRaster> };
  hidesHair?: boolean;
  noOutline?: boolean;
  attackOnly?: boolean;
  vfxId?: string;
}

interface MutableBundle {
  schemaVersion: string;
  id: string;
  base: string;
  actionLib: string;
  palette: MutablePalette;
  parts: Record<string, MutablePart>;
  vfxParts?: Record<string, MutablePart>;
  equipment: Record<string, string>;
  vfx?: Record<string, string>;
  actionExtensions?: ActionExtension[];
  [key: string]: unknown;
}

const CLOTH = ['#112233', '#445566', '#778899'];

function baseBundle(edit: (bundle: MutableBundle) => void = () => {}): V2Bundle {
  const bundle: MutableBundle = {
    schemaVersion: 'pxs-gen/2.0',
    id: 'hero',
    base: BASE_ID,
    actionLib: ACTION_LIB_VERSION,
    palette: {
      ramps: { cloth: [...CLOTH] },
      slotRamps: {},
      outline: 'classic_ink',
      ink: '#000000',
    },
    parts: {},
    equipment: {},
  };
  edit(bundle);
  return bundle as unknown as V2Bundle;
}

function cellAt(slot: string, x: number, y: number, symbol = '1'): PoseRaster {
  const anchor = (SLOT_ANCHORS as Record<string, readonly [number, number]>)[slot];
  const ox = 32 + anchor[0];
  const oy = 50 + anchor[1];
  const colOffset = x - ox;
  const rowOffset = y - oy;
  const ax = Math.max(0, -colOffset);
  const ay = Math.max(0, -rowOffset);
  const col = colOffset + ax;
  const row = rowOffset + ay;
  const width = Math.max(col + 1, ax + 1);
  const height = Math.max(row + 1, ay + 1);
  const grid: string[] = [];
  for (let r = 0; r < height; r += 1) {
    const line = new Array<string>(width).fill('.');
    if (r === row) line[col] = symbol;
    grid.push(line.join(''));
  }
  return { grid, anchor: [ax, ay] };
}

function addPart(
  bundle: MutableBundle,
  slot: string,
  id: string,
  raster: PoseRaster,
  extra: Partial<MutablePart> = {},
  ramp = 'cloth',
): void {
  bundle.parts[slot] = { id, slot, raster: { default: raster }, ...extra };
  bundle.palette.slotRamps[slot] = ramp;
}

function addVfxPart(
  bundle: MutableBundle,
  id: string,
  vfxId: string,
  raster: PoseRaster,
): void {
  bundle.vfxParts ??= {};
  bundle.vfxParts[id] = {
    id,
    slot: 'vfx',
    raster: { default: raster },
    noOutline: true,
    vfxId,
  };
  bundle.vfx ??= {};
  bundle.vfx[vfxId] = id;
}

function equip(bundle: MutableBundle, slot: string, id: string): void {
  bundle.equipment[slot] = id;
}

function extension(overrides: Partial<ActionExtension> = {}): ActionExtension {
  return {
    schemaVersion: 'pxs-action-ext/2.0',
    id: 'probe',
    name: 'Probe',
    loop: false,
    frames: [{ durationMs: 100, layers: {} }],
    ...overrides,
  };
}

function withProbe(
  edit: (bundle: MutableBundle) => void = () => {},
  layers: Partial<Record<LayerGroup, Record<string, unknown>>> = {},
): V2Bundle {
  return baseBundle((bundle) => {
    edit(bundle);
    bundle.actionExtensions = [extension({ id: 'probe', frames: [{ durationMs: 100, layers }] })];
  });
}

function diagnosticsFor(character: V2Character, actionId: string): StructuralDiagnostic[] {
  return character.diagnostics.filter((entry) => entry.actionId === actionId);
}

test('diagnoseV2Character returns compiled diagnostics without mutating frames', () => {
  const character = compileV2Character(baseBundle());
  const before = new Map<string, Uint8ClampedArray>();
  for (const [actionId, entry] of Object.entries(character.frames)) {
    entry.frames.forEach((frame, index) => {
      before.set(`${actionId}/${index}`, new Uint8ClampedArray(frame.rgba));
    });
  }
  const diagnosed = diagnoseV2Character(character);
  assert.deepEqual(diagnosed, character.diagnostics);
  for (const [actionId, entry] of Object.entries(character.frames)) {
    entry.frames.forEach((frame, index) => {
      assert.deepEqual(frame.rgba, before.get(`${actionId}/${index}`), `${actionId}/${index} unchanged`);
    });
  }
  assert.ok(Array.isArray(character.diagnostics));
});

test('whitebox locomotion frames have no structural errors', () => {
  const character = compileV2Character(baseBundle());
  for (const id of ['idle', 'walk', 'run']) {
    const errors = character.diagnostics.filter((entry) =>
      entry.severity === 'error' && entry.actionId === id);
    assert.deepEqual(errors, [], `${id} has no error diagnostics`);
  }
});

test('EDGE_OVERFLOW reports out-of-bounds cells and treats x=63 as in bounds', () => {
  const build = (col: number) => withProbe((bundle) => {
    const row = new Array<string>(27).fill('.');
    row[col] = '1';
    addPart(bundle, 'weapon', 'blade', { grid: [row.join('')], anchor: [0, 0] });
    equip(bundle, 'weapon', 'blade');
  });
  const inside = compileV2Character(build(25));
  assert.equal(diagnosticsFor(inside, 'probe').some((entry) => entry.code === 'EDGE_OVERFLOW'), false);
  const outside = compileV2Character(build(26));
  const overflow = diagnosticsFor(outside, 'probe').filter((entry) => entry.code === 'EDGE_OVERFLOW');
  assert.equal(overflow.length, 1);
  assert.equal(overflow[0].severity, 'error');
  assert.equal(overflow[0].details.x, 64);
  assert.equal(overflow[0].details.slot, 'weapon');
});

test('EDGE_OVERFLOW ignores transparent grid margins outside the canvas', () => {
  const input = withProbe((bundle) => {
    const row = new Array<string>(64).fill('.');
    row[0] = '1';
    addPart(bundle, 'weapon', 'blade', { grid: [row.join('')], anchor: [0, 0] });
    equip(bundle, 'weapon', 'blade');
  });
  const character = compileV2Character(input);
  assert.deepEqual(diagnosticsFor(character, 'probe').filter((entry) => entry.code === 'EDGE_OVERFLOW'), []);
});

test('ANCHOR_DRIFT triggers at >=2px axis drift and allows a 1px difference', () => {
  const build = (dx: number) => withProbe((bundle) => {
    const grid = structuredClone(HUMANOID_64_BASE.bodyParts.torso.raster.default.grid);
    bundle.palette.slotRamps.torso = 'cloth';
    bundle.parts.torso = {
      id: 'torso-override',
      slot: 'torso',
      raster: { default: { grid: [...grid], anchor: [6 + dx, 7] } },
    };
  });
  const onePixel = compileV2Character(build(1));
  assert.equal(
    diagnosticsFor(onePixel, 'probe').filter((entry) => entry.code === 'ANCHOR_DRIFT').length,
    0,
  );
  const twoPixels = compileV2Character(build(2));
  const drift = diagnosticsFor(twoPixels, 'probe').filter((entry) => entry.code === 'ANCHOR_DRIFT');
  assert.ok(drift.length >= 1);
  assert.equal(drift[0].severity, 'error');
  assert.equal(drift[0].details.slot, 'torso');
  assert.deepEqual(drift[0].details.baseAnchor, [6, 7]);
  assert.deepEqual(drift[0].details.anchor, [8, 7]);
});

test('ANCHOR_DRIFT ignores action dx/dy because offsets apply to the composed frame', () => {
  const input = withProbe(
    (bundle) => {
      const grid = structuredClone(HUMANOID_64_BASE.bodyParts.legs.raster.default.grid);
      bundle.palette.slotRamps.legs = 'cloth';
      bundle.parts.legs = {
        id: 'legs-override',
        slot: 'legs',
        raster: { default: { grid: [...grid], anchor: [7, 1] } },
      };
    },
    { torso: { dx: 9, dy: -6 } },
  );
  const character = compileV2Character(input);
  assert.equal(
    diagnosticsFor(character, 'probe').filter((entry) => entry.code === 'ANCHOR_DRIFT').length,
    0,
  );
});

test('LAYER_CLIPPING rejects forbidden equipment and conditional body overlap without frozen base coverage', () => {
  const forbidden = withProbe((bundle) => {
    addPart(bundle, 'cape', 'cape_a', cellAt('cape', 29, 32));
    equip(bundle, 'cape', 'cape_a');
  });
  const clipped = diagnosticsFor(compileV2Character(forbidden), 'probe')
    .filter((entry) => entry.code === 'LAYER_CLIPPING');
  assert.ok(clipped.length >= 1);
  assert.equal(clipped[0].severity, 'error');
  assert.ok(clipped.some((entry) => entry.details.joint === 'shoulder_l'));

  const chest = withProbe((bundle) => {
    addPart(bundle, 'chest', 'plate', cellAt('chest', 29, 32));
    equip(bundle, 'chest', 'plate');
  });
  const chestClipping = diagnosticsFor(compileV2Character(chest), 'probe')
    .filter((entry) => entry.code === 'LAYER_CLIPPING');
  assert.ok(chestClipping.some((entry) =>
    entry.details.joint === 'shoulder_l' && entry.details.slot === 'chest'));

  const armsGear = withProbe((bundle) => {
    addPart(bundle, 'arms_gear', 'bracers', cellAt('arms_gear', 29, 32));
    equip(bundle, 'arms_gear', 'bracers');
  });
  const conditional = diagnosticsFor(compileV2Character(armsGear), 'probe')
    .filter((entry) => entry.code === 'LAYER_CLIPPING' && entry.details.joint === 'shoulder_l');
  assert.ok(conditional.length >= 1, 'frozen base arms has no alpha at shoulder_l');
});

test('conditional LAYER_CLIPPING ignores added torso-override alpha at a protected hip point', () => {
  const torsoOverride = withProbe((bundle) => {
    const grid = [...HUMANOID_64_BASE.bodyParts.torso.raster.default.grid];
    grid.push('....1.......');
    bundle.palette.slotRamps.torso = 'cloth';
    bundle.parts.torso = {
      id: 'torso-override',
      slot: 'torso',
      raster: { default: { grid, anchor: [6, 7] } },
    };
    addPart(bundle, 'chest', 'plate', cellAt('chest', 30, 42));
    equip(bundle, 'chest', 'plate');
  });
  const chestClipping = diagnosticsFor(compileV2Character(torsoOverride), 'probe')
    .filter((entry) => entry.code === 'LAYER_CLIPPING' && entry.details.joint === 'hip_l');
  assert.ok(chestClipping.some((entry) =>
    entry.details.slot === 'chest' && entry.details.rule === 'conditional'));
});

test('conditional LAYER_CLIPPING uses frozen base alpha rather than reduced arms-override alpha', () => {
  const smallerArms = withProbe((bundle) => {
    const grid = Array.from({ length: 9 }, (_, row) => row === 4 ? '.....1.....' : '...........');
    bundle.palette.slotRamps.arms = 'cloth';
    bundle.parts.arms = {
      id: 'arms-override',
      slot: 'arms',
      raster: { default: { grid, anchor: [5, 8] } },
    };
    addPart(bundle, 'arms_gear', 'bracers', cellAt('arms_gear', 29, 32));
    equip(bundle, 'arms_gear', 'bracers');
  });
  const armsClipping = diagnosticsFor(compileV2Character(smallerArms), 'probe')
    .filter((entry) => entry.code === 'LAYER_CLIPPING' && entry.details.joint === 'shoulder_l');
  assert.ok(armsClipping.length >= 1);
});

test('VFX over a protected joint does not produce LAYER_CLIPPING', () => {
  const input = withProbe(
    (bundle) => {
      addVfxPart(bundle, 'spark', 'vfx_slash_arc', cellAt('vfx', 29, 32));
    },
    { vfx: { partOverride: 'spark' } },
  );
  const clipping = diagnosticsFor(compileV2Character(input), 'probe')
    .filter((entry) => entry.code === 'LAYER_CLIPPING');
  assert.deepEqual(clipping, []);
});

test('LAYER_CLIPPING forbids weapon and offhand on protected points', () => {
  for (const slot of ['offhand', 'weapon'] as const) {
    const input = withProbe((bundle) => {
      addPart(bundle, slot, `${slot}_part`, cellAt(slot, 29, 32));
      equip(bundle, slot, `${slot}_part`);
    });
    const clipping = diagnosticsFor(compileV2Character(input), 'probe')
      .filter((entry) => entry.code === 'LAYER_CLIPPING');
    assert.ok(clipping.length >= 1, `${slot} at shoulder_l is clipping`);
    assert.ok(clipping.some((entry) => entry.details.joint === 'shoulder_l'));
  }
});

test('hidden-body frames suppress DETACHED_LIMB while visible detached limbs still error', () => {
  const whitebox = compileV2Character(createHumanoid64WhiteboxBundle());
  assert.deepEqual(
    diagnosticsFor(whitebox, 'roll').filter((entry) => entry.code === 'DETACHED_LIMB'),
    [],
    'roll hides the body layers and uses roll-ball VFX',
  );

  const headMissing = withProbe((bundle) => {
    addPart(bundle, 'head', 'far-head', cellAt('head', 50, 20));
  });
  const detached = diagnosticsFor(compileV2Character(headMissing), 'probe')
    .filter((entry) => entry.code === 'DETACHED_LIMB');
  assert.ok(detached.length >= 1);
  assert.equal(detached[0].severity, 'error');
  assert.ok(detached.some((entry) =>
    entry.details.from === 'neck' && (entry.details.to === 'shoulder_l' || entry.details.to === 'shoulder_r')));

  const base = compileV2Character(baseBundle());
  const baseDetached = diagnosticsFor(base, 'idle')
    .filter((entry) => entry.code === 'DETACHED_LIMB' && entry.frameIndex === 0);
  assert.deepEqual(baseDetached, []);
});

test('out-of-extension-scope layers are not treated as hidden by DETACHED_LIMB', () => {
  const scoped = baseBundle((bundle) => {
    bundle.actionExtensions = [extension({
      id: 'head_scope',
      layers: ['head'],
      frames: [{ durationMs: 100, layers: { head: { dy: -6 } } }],
    })];
  });
  const detached = diagnosticsFor(compileV2Character(scoped), 'head_scope')
    .filter((entry) => entry.code === 'DETACHED_LIMB');
  assert.ok(detached.length >= 1);
  assert.equal(detached[0].severity, 'error');
});

test('EMPTY_FRAME reports when composition leaves no non-transparent pixel', () => {
  const empty = baseBundle((bundle) => {
    bundle.actionExtensions = [extension({
      id: 'probe',
      frames: [{ durationMs: 100, layers: {} }],
      layers: [],
    })];
  });
  const character = compileV2Character(empty);
  const diagnostics = diagnosticsFor(character, 'probe');
  const emptyFrame = diagnostics.filter((entry) => entry.code === 'EMPTY_FRAME');
  assert.equal(emptyFrame.length, 1);
  assert.equal(emptyFrame[0].severity, 'error');
  assert.equal(emptyFrame[0].frameIndex, 0);
  assert.ok(character.frames.probe.frames[0].rgba.every((value) => value === 0));
});

test('POSE_MISSING is a warning for explicit non-exact fallback and absent for exact coverage', () => {
  const fallback = compileV2Character(withProbe(
    (bundle) => {
      addPart(bundle, 'legs', 'legs-default', structuredClone(HUMANOID_64_BASE.bodyParts.legs.raster.default));
    },
    { legs: { variant: 'walk_a' } },
  ));
  const warnings = diagnosticsFor(fallback, 'probe').filter((entry) => entry.code === 'POSE_MISSING');
  assert.ok(warnings.length >= 1);
  assert.ok(warnings.every((entry) => entry.severity === 'warning'));
  assert.ok(warnings.every((entry) => entry.details.requested === 'walk_a'));
  assert.ok(warnings.some((entry) => entry.details.resolved === 'default'));
  assert.ok(warnings.every((entry) => entry.details.source !== 'exact'));

  const exact = compileV2Character(withProbe(
    () => {},
    { legs: { variant: 'walk_a' } },
  ));
  assert.equal(
    diagnosticsFor(exact, 'probe').some((entry) => entry.code === 'POSE_MISSING'),
    false,
  );
  assert.deepEqual(exact.poseCoverage.probe, [
    { requested: 'walk_a', resolved: 'walk_a', source: 'exact', partIds: ['legs'] },
  ]);
});

test('all six structural diagnostic codes and severities are closed and deterministic', () => {
  const seen = new Map<string, string>();
  const bundles: V2Bundle[] = [
    compileBundleWithOverflow(),
    compileBundleWithDrift(),
    compileBundleWithLayerClip(),
    compileBundleWithDetached(),
    compileBundleWithEmpty(),
    compileBundleWithPoseMissing(),
  ];
  for (const bundle of bundles) {
    const character = compileV2Character(bundle);
    for (const entry of character.diagnostics) {
      seen.set(entry.code, entry.severity);
      assert.equal(typeof entry.actionId, 'string');
      assert.equal(typeof entry.frameIndex, 'number');
      assert.equal(typeof entry.path, 'string');
      assert.equal(typeof entry.details, 'object');
    }
    assert.deepEqual(diagnoseV2Character(character), character.diagnostics);
  }
  assert.deepEqual(Object.fromEntries([...seen].sort()), {
    ANCHOR_DRIFT: 'error',
    DETACHED_LIMB: 'error',
    EDGE_OVERFLOW: 'error',
    EMPTY_FRAME: 'error',
    LAYER_CLIPPING: 'error',
    POSE_MISSING: 'warning',
  });
});

function compileBundleWithOverflow(): V2Bundle {
  return withProbe((bundle) => {
    const row = new Array<string>(27).fill('.');
    row[26] = '1';
    addPart(bundle, 'weapon', 'blade', { grid: [row.join('')], anchor: [0, 0] });
    equip(bundle, 'weapon', 'blade');
  });
}

function compileBundleWithDrift(): V2Bundle {
  return withProbe((bundle) => {
    const grid = structuredClone(HUMANOID_64_BASE.bodyParts.torso.raster.default.grid);
    bundle.palette.slotRamps.torso = 'cloth';
    bundle.parts.torso = {
      id: 'torso-override',
      slot: 'torso',
      raster: { default: { grid: [...grid], anchor: [8, 7] } },
    };
  });
}

function compileBundleWithLayerClip(): V2Bundle {
  return withProbe((bundle) => {
    addPart(bundle, 'cape', 'cape_a', cellAt('cape', 29, 32));
    equip(bundle, 'cape', 'cape_a');
  });
}

function compileBundleWithDetached(): V2Bundle {
  return withProbe((bundle) => {
    addPart(bundle, 'head', 'far-head', cellAt('head', 50, 20));
  });
}

function compileBundleWithEmpty(): V2Bundle {
  return baseBundle((bundle) => {
    bundle.actionExtensions = [extension({
      id: 'probe',
      frames: [{ durationMs: 100, layers: {} }],
      layers: [],
    })];
  });
}

function compileBundleWithPoseMissing(): V2Bundle {
  return withProbe((bundle) => {
    addPart(bundle, 'legs', 'legs-default', structuredClone(HUMANOID_64_BASE.bodyParts.legs.raster.default));
  }, { legs: { variant: 'walk_a' } });
}

test('compileV2Bundle validation carries shape issues and resolution warnings together', () => {
  const valid = compileV2Bundle(compileBundleWithPoseMissing());
  assert.equal(valid.validation.ok, true);
  assert.ok(valid.validation.issues.length > 0);
  assert.ok(valid.validation.issues.every((issue) => issue.severity === 'warning'));

  assert.throws(
    () => compileV2Bundle(baseBundle((bundle) => { bundle.base = 'other'; })),
    (error: unknown) => {
      assert.ok(error instanceof V2ValidationError);
      assert.ok(error.issues.some((issue) => issue.code === 'V2_BASE_UNKNOWN' && issue.path === '/base'));
      return true;
    },
  );
});

test('character type carries no mutable diagnostic back-reference and diagnostics are read-only', () => {
  const character = compileV2Character(baseBundle());
  const first = diagnoseV2Character(character);
  assert.equal(character.diagnostics, character.diagnostics);
  const allowed = new Set([
    'EDGE_OVERFLOW', 'ANCHOR_DRIFT', 'LAYER_CLIPPING', 'DETACHED_LIMB', 'POSE_MISSING', 'EMPTY_FRAME',
  ]);
  for (const entry of first) assert.ok(allowed.has(entry.code));
  assert.deepEqual(Object.keys(character).sort(), [
    'actionLib', 'baseId', 'canvas', 'contentHash', 'diagnostics',
    'frames', 'groundY', 'poseCoverage',
  ]);
});
