import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { compilePixelCharacter } from '@pxs-gen/pixel';
import { TIER_DETAIL, craftFramesFromBundle, detectNaiveUpscale, measureDetailDensity } from '@pxs-gen/craft';
import type { DirectionId } from '@pxs-gen/protocol';

import {
  BAKE_ACTIONS,
  BakeryError,
  JOINT_HIERARCHY,
  POSE_LIBRARY,
  SHADE_BANDS,
  TIER_PROJECTION,
  YAW,
  bakeCharacter,
  bakeToBundle,
  posesFor,
  validateBakeSpec,
  type BakeActionId,
  type BakeJoint,
  type BakePose,
  type BakeRigSpec,
  type BakeResult,
  type BakeryErrorCode,
} from '../src/index.ts';
import { enforceCraftGate, repairProjectionCraft, type FrameProjection } from '../src/bake.ts';
import { celMinBandArea, celShadeFrame, checkCelSpeckleGate } from '../src/cel.ts';

const fixture = JSON.parse(
  readFileSync(new URL('./fixtures/rig-vanguard.json', import.meta.url), 'utf8'),
) as BakeRigSpec;

const JOINTS: readonly BakeJoint[] = [
  'root',
  'torso',
  'head',
  'arm_r',
  'arm_l',
  'hand_r',
  'hand_l',
  'leg_r',
  'leg_l',
  'cape',
];

const DIRS_4: readonly DirectionId[] = ['e', 'w', 'n', 's'];
const DIRS_8: readonly DirectionId[] = ['e', 'ne', 'n', 'nw', 'w', 'sw', 's', 'se'];

function actionsForTier(tier: BakeRigSpec['tier']): readonly BakeActionId[] {
  return tier === 48 ? ['idle', 'walk', 'attack'] : [...BAKE_ACTIONS];
}

function makeSpec(
  tier: BakeRigSpec['tier'],
  facing: BakeRigSpec['facing'],
  actions: readonly BakeActionId[] = actionsForTier(tier),
): BakeRigSpec {
  return validateBakeSpec({ ...fixture, tier, facing, actions });
}

function frameCountFor(action: BakeActionId, tier: BakeRigSpec['tier']): number {
  const table: Record<BakeActionId, Record<BakeRigSpec['tier'], number>> = {
    idle: { 48: 4, 72: 4, 128: 6, 256: 6 },
    walk: { 48: 4, 72: 6, 128: 8, 256: 8 },
    attack: { 48: 4, 72: 5, 128: 6, 256: 6 },
    slash: { 48: 0, 72: 5, 128: 6, 256: 6 },
    roll: { 48: 0, 72: 5, 128: 6, 256: 6 },
    dash: { 48: 0, 72: 3, 128: 4, 256: 4 },
  };
  return table[action][tier];
}

function admittedDirections(facing: BakeRigSpec['facing']): readonly DirectionId[] {
  return facing === '8dir' ? DIRS_8 : DIRS_4;
}

const bakeCache = new Map<string, BakeResult>();

function cachedBake(tier: BakeRigSpec['tier'], facing: BakeRigSpec['facing'], actions?: readonly BakeActionId[]): BakeResult {
  const list = actions ?? actionsForTier(tier);
  const key = `${tier}:${facing}:${list.join(',')}`;
  const existing = bakeCache.get(key);
  if (existing) return existing;
  const result = bakeCharacter(makeSpec(tier, facing, list));
  bakeCache.set(key, result);
  return result;
}

function expectBakeryError(fn: () => unknown, code: BakeryErrorCode): void {
  assert.throws(fn, (error: unknown) => {
    assert.ok(error instanceof BakeryError, `expected BakeryError, got ${String(error)}`);
    assert.equal(error.code, code);
    assert.equal(error.name, 'BakeryError');
    return true;
  });
}

function opaqueMask(rgba: Uint8Array | Uint8ClampedArray, size: number): boolean[] {
  const mask: boolean[] = [];
  for (let index = 0; index < size * size; index += 1) mask.push(rgba[index * 4 + 3] > 0);
  return mask;
}

function silhouetteDistance(left: readonly boolean[], right: readonly boolean[]): number {
  let changed = 0;
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) changed += 1;
  }
  return changed;
}

test('pose constants and posesFor match the §3.5.3 table', () => {
  assert.deepEqual(YAW, {
    e: 0,
    ne: Math.PI / 4,
    n: Math.PI / 2,
    nw: (3 * Math.PI) / 4,
    w: Math.PI,
    sw: (-3 * Math.PI) / 4,
    s: -Math.PI / 2,
    se: -Math.PI / 4,
  });
  assert.deepEqual([...SHADE_BANDS], [0.12, 0.3, 0.55, 0.8]);
  assert.deepEqual(JOINT_HIERARCHY, {
    torso: 'root',
    head: 'torso',
    arm_r: 'torso',
    arm_l: 'torso',
    hand_r: 'arm_r',
    hand_l: 'arm_l',
    leg_r: 'root',
    leg_l: 'root',
    cape: 'torso',
  });
  assert.deepEqual(TIER_PROJECTION, {
    48: { cellWidth: 48, cellHeight: 48, groundY: 44, pixelsPerUnit: 40 },
    72: { cellWidth: 72, cellHeight: 72, groundY: 66, pixelsPerUnit: 60 },
    128: { cellWidth: 128, cellHeight: 128, groundY: 118, pixelsPerUnit: 108 },
    256: { cellWidth: 256, cellHeight: 256, groundY: 240, pixelsPerUnit: 224 },
  });
  assert.deepEqual(TIER_DETAIL, {
    48: { boundaryTurns: 24, headShadePairs: 4, foldSegments: 1, hardwareBlobs: 1, stairRunLengths: 1, maxUniformBlockRatioVs48: null },
    72: { boundaryTurns: 36, headShadePairs: 6, foldSegments: 2, hardwareBlobs: 2, stairRunLengths: 2, maxUniformBlockRatioVs48: null },
    128: { boundaryTurns: 60, headShadePairs: 10, foldSegments: 3, hardwareBlobs: 3, stairRunLengths: 2, maxUniformBlockRatioVs48: null },
    256: { boundaryTurns: 120, headShadePairs: 16, foldSegments: 5, hardwareBlobs: 5, stairRunLengths: 2, maxUniformBlockRatioVs48: null },
  });

  assert.equal(POSE_LIBRARY.attack.length, 5);
  assert.equal(POSE_LIBRARY.slash.length, 5);
  assert.equal(POSE_LIBRARY.idle.length, 4);
  assert.equal(POSE_LIBRARY.walk.length, 4);
  assert.equal(POSE_LIBRARY.roll.length, 5);
  assert.equal(POSE_LIBRARY.dash.length, 3);
  for (const action of BAKE_ACTIONS) {
    for (const pose of POSE_LIBRARY[action]) {
      for (const joint of JOINTS) assert.ok(pose[joint] !== undefined, `${action} pose missing ${joint}`);
    }
  }

  const attackWindup = POSE_LIBRARY.attack[1];
  assert.deepEqual(attackWindup.torso, { yaw: -15, pitch: -5, roll: -4 });
  assert.deepEqual(attackWindup.root.offset, [0, -0.02, 0]);
  assert.deepEqual(attackWindup.leg_r.offset, [-0.1, 0, 0]);
  assert.deepEqual(attackWindup.leg_l.offset, [0.1, 0, 0]);
  assert.deepEqual(attackWindup.hand_r, { pitch: -60, yaw: -35, roll: -20 });
  assert.deepEqual(attackWindup.hand_l, { pitch: 40, yaw: -10 });
  assert.deepEqual(attackWindup.cape, { pitch: 8 });

  const attackStrike = POSE_LIBRARY.attack[2];
  assert.deepEqual(attackStrike.torso, { yaw: 20, pitch: 8, roll: 5 });
  assert.deepEqual(attackStrike.root.offset, [0, -0.05, 0]);
  assert.deepEqual(attackStrike.leg_l.offset, [0.18, 0, 0]);
  assert.deepEqual(attackStrike.hand_r, { pitch: 50, yaw: 60, roll: 15 });
  assert.deepEqual(attackStrike.hand_l, { pitch: 10, yaw: 15 });
  assert.deepEqual(attackStrike.cape, { pitch: -6 });

  assert.deepEqual(POSE_LIBRARY.slash[2].torso, { yaw: 25, pitch: 10, roll: 6 });
  assert.deepEqual(POSE_LIBRARY.slash[2].hand_r, { pitch: 40, yaw: 70, roll: 20 });
  assert.deepEqual(POSE_LIBRARY.slash[3].hand_r, { pitch: 60, yaw: 85, roll: 12 });
  assert.deepEqual(POSE_LIBRARY.walk[0].root.offset, [0, -0.01, 0]);
  assert.deepEqual(POSE_LIBRARY.walk[0].leg_r.offset, [-0.14, 0, 0]);
  assert.deepEqual(POSE_LIBRARY.walk[0].leg_l.offset, [0.04, 0, 0]);
  assert.deepEqual(POSE_LIBRARY.walk[2].leg_l.offset, [-0.14, 0, 0]);
  assert.deepEqual(POSE_LIBRARY.idle[2].torso, { pitch: 2 });
  assert.deepEqual(POSE_LIBRARY.idle[2].cape, { pitch: 1 });
  assert.deepEqual(POSE_LIBRARY.roll[2].torso, { pitch: 80 });
  assert.deepEqual(POSE_LIBRARY.roll[2].root.offset, [0, -0.15, 0]);
  assert.deepEqual(POSE_LIBRARY.roll[2].cape, { pitch: 18 });
  assert.deepEqual(POSE_LIBRARY.dash[1].root.offset, [0, -0.05, 0]);
  assert.deepEqual(POSE_LIBRARY.dash[1].leg_r.offset, [-0.16, 0, 0]);
  assert.deepEqual(POSE_LIBRARY.dash[1].hand_r, { pitch: 70, yaw: 20 });
  assert.deepEqual(POSE_LIBRARY.dash[1].hand_l, { pitch: 10 });

  const pitches = (poses: readonly { hand_r: { pitch?: number } }[]): number[] => poses.map((pose) => pose.hand_r.pitch ?? 0);
  assert.deepEqual(pitches(posesFor('attack', 4)), [45, -60, 50, 70]);
  assert.deepEqual(pitches(posesFor('attack', 5)), [45, -60, 50, 70, 45]);
  assert.deepEqual(pitches(posesFor('attack', 6)), [45, -60, 50, 50, 70, 45]);
  assert.deepEqual(posesFor('slash', 6).map((pose) => pose.torso.yaw ?? 0), [0, -20, 25, 25, 12, 0]);
  assert.deepEqual(posesFor('idle', 6).map((pose) => pose.torso.pitch ?? 0), [0, 0, 2, 0, 0, 0]);
  assert.deepEqual(posesFor('walk', 6).map((pose) => pose.leg_r.offset?.[0] ?? 0), [-0.14, -0.09, 0.04, -0.09, -0.09, -0.09]);
  assert.deepEqual(posesFor('dash', 4).map((pose) => pose.root.offset?.[1] ?? 0), [0, -0.05, -0.05, -0.05]);
  expectBakeryError(() => posesFor('attack', 0), 'BAKE_INPUT_INVALID');
  expectBakeryError(() => posesFor('attack', 2.5), 'BAKE_INPUT_INVALID');
  expectBakeryError(() => posesFor('dance' as BakeActionId, 4), 'BAKE_ACTION_UNKNOWN');
});

test('validateBakeSpec and posesFor refuse malformed input with stable codes', () => {
  assert.equal(validateBakeSpec(fixture).id, fixture.id);
  expectBakeryError(() => validateBakeSpec(null), 'BAKE_INPUT_INVALID');
  expectBakeryError(() => validateBakeSpec({ ...fixture, schema: 'pxs-gen/bake-rig/0' }), 'BAKE_INPUT_INVALID');
  expectBakeryError(() => validateBakeSpec({ ...fixture, tier: 96 }), 'BAKE_TIER_UNSUPPORTED');
  expectBakeryError(() => validateBakeSpec({ ...fixture, facing: '2dir' }), 'BAKE_INPUT_INVALID');

  const missingJoints = { ...fixture } as Record<string, unknown>;
  delete missingJoints.joints;
  expectBakeryError(() => validateBakeSpec(missingJoints), 'BAKE_INPUT_INVALID');

  const missingOne = { ...fixture.joints } as Record<string, unknown>;
  delete missingOne.cape;
  expectBakeryError(() => validateBakeSpec({ ...fixture, joints: missingOne }), 'BAKE_INPUT_INVALID');

  expectBakeryError(
    () => validateBakeSpec({ ...fixture, joints: { ...fixture.joints, tail: [0, 0, 0] } }),
    'BAKE_INPUT_INVALID',
  );
  expectBakeryError(
    () => validateBakeSpec({ ...fixture, shapes: fixture.shapes.map((shape, index) => (index === 0 ? { ...shape, joint: 'tail' } : shape)) }),
    'BAKE_INPUT_INVALID',
  );
  expectBakeryError(
    () => validateBakeSpec({ ...fixture, shapes: fixture.shapes.map((shape, index) => (index === 0 ? { ...shape, slot: 'missing' } : shape)) }),
    'BAKE_SLOT_UNDEFINED',
  );
  expectBakeryError(
    () => validateBakeSpec({ ...fixture, shapes: [...fixture.shapes, { kind: 'cone', slot: 'torso', center: [0, 0.5, 0] }] }),
    'BAKE_INPUT_INVALID',
  );
  expectBakeryError(
    () => validateBakeSpec({ ...fixture, shapes: [{ kind: 'box', slot: 'torso', size: [0.1, 0, 0.1], center: [0, 0.5, 0] }] }),
    'BAKE_INPUT_INVALID',
  );
  expectBakeryError(() => validateBakeSpec({ ...fixture, equipment: { ...fixture.equipment, ghost: 'ghost' } }), 'BAKE_SLOT_UNDEFINED');
  expectBakeryError(() => validateBakeSpec({ ...fixture, actions: ['dance'] }), 'BAKE_ACTION_UNKNOWN');
  expectBakeryError(() => validateBakeSpec({ ...fixture, actions: ['slash'] }), 'BAKE_ACTION_UNKNOWN');
  expectBakeryError(() => validateBakeSpec({ ...fixture, seed: -1 }), 'BAKE_INPUT_INVALID');
  expectBakeryError(() => validateBakeSpec({ ...fixture, palette: { ...fixture.palette, slots: {} } }), 'BAKE_INPUT_INVALID');
});

test('4-dir and 8-dir bakes expose every action frame and compile through @pxs-gen/pixel', () => {
  for (const facing of ['4dir', '8dir'] as const) {
    const tier = 72;
    const actions = actionsForTier(tier);
    const result = cachedBake(tier, facing, actions);
    assert.equal(result.schema, 'pxs-gen/bake-result/1');
    assert.equal(result.bundle.id, fixture.id);
    assert.equal(result.bundle.rig.facing.mode, facing);
    assert.equal(result.craft.schema, 'pxs-gen/craft-bundle-audit/1');
    assert.ok(result.cel.length > 0);
    assert.ok(result.cel.every((report) => report.tier === tier && report.specklePct <= 1));
    assert.ok(result.detail.length > 0);
    assert.ok(result.detail.every((report) => report.tier === tier && report.meetsTierDetail));

    const directions = admittedDirections(facing);
    const partIds = Object.keys(result.bundle.parts);
    assert.ok(partIds.length > 0);
    for (const action of actions) {
      const count = frameCountFor(action, tier);
      for (const direction of directions) {
        const compiled = compilePixelCharacter(result.bundle, { facing: direction });
        assert.equal(compiled.styleId, 'sel_out_unified');
        assert.equal(compiled.frames[action].length, count);
        for (const frame of compiled.frames[action]) {
          assert.equal(frame.width, TIER_PROJECTION[tier].cellWidth);
          assert.equal(frame.height, TIER_PROJECTION[tier].cellHeight);
        }
      }
      for (let frameIndex = 0; frameIndex < count; frameIndex += 1) {
        for (const direction of directions) {
          const key = `${action}.${frameIndex}@${direction}`;
          for (const partId of partIds) {
            assert.ok(result.grids[partId]?.[key], `grids[${partId}][${key}] missing`);
            const payload = result.bundle.parts[partId].representations['pxs-2d'] as { variants?: Record<string, { grid: string[] }> };
            assert.ok(payload.variants?.[key], `variant ${key} missing on ${partId}`);
            for (const row of result.grids[partId][key]) assert.equal(row.length, result.grids[partId][key][0]?.length ?? 0);
          }
        }
      }
    }
  }
});

test('attack rest, windup and strike silhouettes differ', () => {
  const result = cachedBake(72, '8dir');
  const compiled = compilePixelCharacter(result.bundle, { facing: 'e' });
  const frames = compiled.frames.attack;
  assert.ok(frames.length >= 5);
  const rest = opaqueMask(frames[0].rgba, frames[0].width);
  const windup = opaqueMask(frames[1].rgba, frames[1].width);
  const strike = opaqueMask(frames[2].rgba, frames[2].width);
  assert.ok(silhouetteDistance(rest, windup) > 0, 'rest and windup silhouettes must differ');
  assert.ok(silhouetteDistance(rest, strike) > 0, 'rest and strike silhouettes must differ');
  assert.ok(silhouetteDistance(windup, strike) > 0, 'windup and strike silhouettes must differ');
});

test('slash rest, windup and strike silhouettes differ', () => {
  const result = cachedBake(72, '8dir');
  const compiled = compilePixelCharacter(result.bundle, { facing: 'e' });
  const frames = compiled.frames.slash;
  assert.ok(frames.length >= 5);
  const rest = opaqueMask(frames[0].rgba, frames[0].width);
  const windup = opaqueMask(frames[1].rgba, frames[1].width);
  const strike = opaqueMask(frames[2].rgba, frames[2].width);
  assert.ok(silhouetteDistance(rest, windup) > 0, 'rest and windup silhouettes must differ');
  assert.ok(silhouetteDistance(rest, strike) > 0, 'rest and strike silhouettes must differ');
  assert.ok(silhouetteDistance(windup, strike) > 0, 'windup and strike silhouettes must differ');
});

test('every tier bakes natively sized, meets tier detail, resists upscale detection and is deterministic', () => {
  for (const tier of [48, 72, 128, 256] as const) {
    const result = tier === 72 ? cachedBake(72, '8dir') : cachedBake(tier, '4dir', tier === 48 ? ['idle', 'attack'] : ['idle']);
    const projection = TIER_PROJECTION[tier];
    assert.equal(projection.cellWidth, tier);
    assert.equal(projection.cellHeight, tier);
    assert.equal(result.cel.length > 0 && result.cel.every((report) => report.specklePct <= 1), true);
    assert.ok(result.detail.length > 0, `tier ${tier} detail empty`);
    for (const report of result.detail) {
      assert.equal(report.tier, tier);
      assert.equal(report.meetsTierDetail, true, `tier ${tier} detail ${JSON.stringify(report)}`);
    }
    assert.equal(result.craft.schema, 'pxs-gen/craft-bundle-audit/1');

    const compiled = compilePixelCharacter(result.bundle, { facing: 'e' });
    const frame = compiled.frames.idle[0];
    assert.equal(frame.width, tier);
    assert.equal(frame.height, tier);

    const payload = result.bundle.parts[Object.keys(result.bundle.parts)[0]].representations['pxs-2d'] as { grid: string[] };
    assert.equal(payload.grid.length, tier);
    assert.equal(payload.grid[0].length, tier);

    const craftFrames = craftFramesFromBundle(result.bundle, { actions: ['idle'], facing: 'e' });
    assert.equal(craftFrames.length, 1);
    const firstFrame = craftFrames[0].frames[0];
    assert.equal(measureDetailDensity(firstFrame, tier).meetsTierDetail, true);
    for (const k of [2, 3, 4]) {
      assert.equal(detectNaiveUpscale(firstFrame, null, k), false, `tier ${tier} looks like a ${k}x upscale`);
    }
  }

  const spec48 = makeSpec(48, '4dir', ['idle', 'attack']);
  const first = bakeCharacter(spec48);
  const second = bakeCharacter(spec48);
  assert.equal(first.hash, second.hash);
  assert.equal(first.hash.length, 64);
  assert.deepEqual(bakeToBundle(spec48), first.bundle);
});

test('enforceCraftGate rejects a non-sequence frame craft failure even when motion passes', () => {
  const actionAudit = {
    schema: 'pxs-gen/craft-audit/1',
    passed: false,
    thresholds: {},
    frames: [],
    sequence: { frameCount: 2, deltas: [5], nonStaticFrameDelta: null, gate: 'skipped' },
    worst: { outer2pxPct: 0, lCornerDoubles: 0, orphanColorPct: 0, flatBlobPct: 0, minShadesPerPrimary: 3 },
    failures: [{
      code: 'CRAFT_OUTER_2PX',
      gate: 'outer2px',
      frameIndex: 0,
      metric: 'outer2pxPct',
      value: 9,
      threshold: 5,
      operator: '<=',
      message: 'outer2pxPct 9 exceeds max 5',
    }],
  };
  const audit = {
    schema: 'pxs-gen/craft-bundle-audit/1',
    passed: false,
    actions: { idle: actionAudit },
  };
  const actionPoses = new Map<BakeActionId, readonly BakePose[]>([
    ['idle', [{ ...POSE_LIBRARY.idle[0] }, { ...POSE_LIBRARY.idle[2] }]],
  ]);
  const gated = enforceCraftGate(audit as unknown as Parameters<typeof enforceCraftGate>[0], actionPoses);
  assert.equal(gated.passed, false);
  assert.equal(gated.actions.idle?.passed, false);
  assert.equal(gated.actions.idle?.sequence.gate, 'pass');
  assert.equal(gated.actions.idle?.failures.length, 1);
  assert.equal(gated.actions.idle?.failures[0]?.gate, 'outer2px');
});

test('clean cel bands report zero grain and crafted single-pixel band frames throw BAKE_CEL_SPECKLE', () => {
  assert.deepEqual([48, 72, 128, 256].map((tier) => celMinBandArea(tier as 48 | 72 | 128 | 256)), [4, 6, 11, 21]);

  const result = cachedBake(72, '8dir');
  for (const report of result.cel) {
    assert.ok(report.specklePct <= 1, `specklePct ${report.specklePct}`);
  }

  const width = 16;
  const height = 16;
  const total = width * height;
  const slotIndex = new Int32Array(total).fill(-1);
  const nx = new Float64Array(total);
  const ny = new Float64Array(total);
  const nz = new Float64Array(total);
  const paint = (x: number, y: number): void => {
    const index = y * width + x;
    slotIndex[index] = 0;
    nx[index] = 0;
    ny[index] = 0;
    nz[index] = -1;
  };
  for (let y = 2; y < 10; y += 1) for (let x = 2; x < 10; x += 1) paint(x, y);
  for (const [x, y] of [[13, 2], [14, 5], [13, 9], [14, 13]] as const) paint(x, y);
  const grainyShades = new Uint8Array(total);
  for (let index = 0; index < total; index += 1) grainyShades[index] = slotIndex[index] >= 0 ? 2 : 0;
  for (const [x, y] of [[4, 4], [6, 6], [8, 4], [5, 8]] as const) grainyShades[y * width + x] = 1;
  expectBakeryError(
    () => checkCelSpeckleGate(width, height, slotIndex, ['body'], grainyShades, 48),
    'BAKE_CEL_SPECKLE',
  );

  const cleanSlots = new Int32Array(total).fill(-1);
  for (let y = 2; y < 12; y += 1) {
    for (let x = 2; x < 12; x += 1) {
      const index = y * width + x;
      cleanSlots[index] = 0;
      nx[index] = 0;
      ny[index] = 0;
      nz[index] = -1;
    }
  }
  const clean = celShadeFrame(width, height, cleanSlots, ['body'], nx, ny, nz, 48);
  assert.equal(clean.cel.specklePct, 0);
});

test('craft repair leaves no shade region below celMinBandArea when carving near the minimum', () => {
  const tier = 72 as const;
  const minArea = celMinBandArea(tier);
  const chars = ['.', 'a', 'b', 'c', 'd', 'e'];
  type Bar = readonly [x: number, y: number, length: number, shade: number];
  const makeProjection = (bars: readonly Bar[]): FrameProjection => {
    const rows = Array.from({ length: tier }, () => new Array<string>(tier).fill('.'));
    for (const [x, y, length, shade] of bars) {
      for (let offset = 0; offset < length; offset += 1) rows[y]![x + offset] = chars[shade] as string;
    }
    return {
      slots: new Map([['torso', { grid: rows.map((row) => row.join('')), anchor: [0, 0] }]]),
      cel: { tier, specklePct: 0, bandsPerSlot: {} },
      rawMask: new Uint8Array(tier * tier),
    };
  };
  const pivotBySlot = new Map<string, [number, number]>([['torso', [0, 0]]]);
  const smallestRegion = (projection: FrameProjection): number => {
    const grid = projection.slots.get('torso')?.grid ?? [];
    const seen = new Set<number>();
    let smallest = Infinity;
    for (let y = 0; y < tier; y += 1) {
      for (let x = 0; x < tier; x += 1) {
        const ch = grid[y]?.[x] ?? '.';
        if (ch === '.' || seen.has(y * tier + x)) continue;
        const stack: Array<[number, number]> = [[x, y]];
        seen.add(y * tier + x);
        let area = 0;
        while (stack.length > 0) {
          const [cx, cy] = stack.pop() as [number, number];
          area += 1;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
            const nx = cx + dx;
            const ny = cy + dy;
            if (nx < 0 || ny < 0 || nx >= tier || ny >= tier || seen.has(ny * tier + nx)) continue;
            if ((grid[ny]?.[nx] ?? '.') !== ch) continue;
            seen.add(ny * tier + nx);
            stack.push([nx, ny]);
          }
        }
        if (area < smallest) smallest = area;
      }
    }
    return smallest;
  };
  const repair = (projection: FrameProjection): void => {
    repairProjectionCraft(new Set([projection]), ['torso'], pivotBySlot, tier);
  };

  for (const length of [minArea + 1, 2 * minArea - 1]) {
    const step3 = makeProjection([[4, 4, length, 2]]);
    repair(step3);
    const smallest = smallestRegion(step3);
    assert.ok(smallest >= minArea, `step 3 source ${length} left a ${smallest}-cell shade region`);
  }

  for (const length of [minArea + 1, 2 * minArea - 1]) {
    const smaller = length === minArea + 1 ? minArea : minArea + 4;
    const step4 = makeProjection([[4, 2, length, 2], [4, 6, smaller, 1], [4, 10, smaller, 3]]);
    repair(step4);
    const smallest = smallestRegion(step4);
    assert.ok(smallest >= minArea, `step 4 source ${length} left a ${smallest}-cell shade region`);
  }

  const leftover = makeProjection([
    [4, 9, 2, 1],
    [4, 10, 8, 2],
    [4, 11, 8, 2],
    [4, 12, 8, 2],
    [4, 20, 10, 3],
  ]);
  repair(leftover);
  const smallest = smallestRegion(leftover);
  assert.ok(smallest >= minArea, `post-repair cleanup left a ${smallest}-cell shade region`);
  assert.equal(leftover.cel.specklePct, 0);
  assert.ok((leftover.cel.bandsPerSlot.torso ?? 0) >= 3);
});

test('third-band restore advances the carve cursor so a second attempt carves a new slice', () => {
  const tier = 72 as const;
  const minArea = celMinBandArea(tier);
  const chars = ['.', 'a', 'b', 'c', 'd', 'e'];
  const torsoRows = Array.from({ length: tier }, () => new Array<string>(tier).fill('.'));
  const capeRows = Array.from({ length: tier }, () => new Array<string>(tier).fill('.'));
  // Torso: a 22-cell single shade after tiny 1-cell shades are merge-cleaned into it.
  const torsoX = 4;
  const torsoLength = 3 * minArea + 4;
  for (let offset = 0; offset < torsoLength - 2; offset += 1) torsoRows[8]![torsoX + offset] = chars[2] as string;
  torsoRows[8]![torsoX + torsoLength - 2] = chars[3] as string;
  torsoRows[8]![torsoX + torsoLength - 1] = chars[4] as string;
  // Another slot keeps the torso primary threshold and blob gate from firing before cleanup.
  for (const [rowIndex, shade] of [[12, 1], [14, 2], [16, 3]] as const) {
    for (let offset = 0; offset < 20; offset += 1) capeRows[rowIndex]![4 + offset] = chars[shade] as string;
  }
  const projection: FrameProjection = {
    slots: new Map([
      ['torso', { grid: torsoRows.map((row) => row.join('')), anchor: [0, 0] }],
      ['cape', { grid: capeRows.map((row) => row.join('')), anchor: [0, 0] }],
    ]),
    cel: { tier, specklePct: 0, bandsPerSlot: {} },
    rawMask: new Uint8Array(tier * tier),
  };
  repairProjectionCraft(
    new Set([projection]),
    ['torso', 'cape'],
    new Map([['torso', [0, 0]], ['cape', [0, 0]]]),
    tier,
  );
  const row = projection.slots.get('torso')?.grid[8] ?? '';
  const shades = new Set<string>();
  let current = '.';
  let runLength = 0;
  for (let x = torsoX; x < torsoX + torsoLength; x += 1) {
    const ch = row[x] ?? '.';
    if (ch === '.') continue;
    shades.add(ch);
    if (ch === current) {
      runLength += 1;
      continue;
    }
    if (current !== '.') {
      assert.ok(runLength >= minArea, `shade ${current} run ${runLength} < ${minArea}`);
    }
    current = ch;
    runLength = 1;
  }
  if (current !== '.') assert.ok(runLength >= minArea, `shade ${current} run ${runLength} < ${minArea}`);
  assert.equal(shades.size, 3, `expected 3 distinct shades, got ${[...shades].join('')}`);
  assert.equal(projection.cel.bandsPerSlot.torso, 3);
  assert.ok(projection.cel.specklePct <= 1, `specklePct ${projection.cel.specklePct}`);
});

test('BakeResult.cel reports post-repair emitted grids', () => {
  const cases: ReadonlyArray<readonly [BakeRigSpec['tier'], BakeRigSpec['facing'], readonly BakeActionId[]]> = [
    [48, '4dir', ['idle', 'attack']],
    [72, '8dir', actionsForTier(72)],
    [128, '4dir', ['idle']],
    [256, '4dir', ['idle']],
  ];
  for (const [tier, facing, actions] of cases) {
    const result = cachedBake(tier, facing, actions);
    const projection = TIER_PROJECTION[tier];
    const bundle = result.bundle;
    const slots = Object.keys(bundle.rig.slots);
    const measureEmitted = (action: BakeActionId, frameIndex: number) => {
      const total = tier * tier;
      const slotIndex = new Int32Array(total).fill(-1);
      const shades = new Uint8Array(total);
      const key = `${action}.${frameIndex}@e`;
      for (let slotNumber = 0; slotNumber < slots.length; slotNumber += 1) {
        const slot = slots[slotNumber] as string;
        const pivot = bundle.rig.sockets[slot]?.pivot;
        assert.ok(pivot, `${slot} pivot`);
        const px = Math.floor(projection.cellWidth / 2) + Math.round(pivot[0] * projection.pixelsPerUnit);
        const py = Math.floor(projection.groundY) - Math.round(pivot[1] * projection.pixelsPerUnit);
        const part = Object.values(bundle.parts).find((entry) => entry.slot === slot);
        assert.ok(part, `${slot} part`);
        const payload = part.representations['pxs-2d'] as {
          variants?: Record<string, { anchor: [number, number]; grid: string[] }>;
        };
        const variant = payload.variants?.[key];
        if (!variant) continue;
        for (let row = 0; row < variant.grid.length; row += 1) {
          const line = variant.grid[row] ?? '';
          for (let col = 0; col < line.length; col += 1) {
            const ch = line[col];
            if (ch === undefined || ch === '.' || ch === ' ') continue;
            const shade = ch.charCodeAt(0) - 96;
            if (shade < 1 || shade > 5) continue;
            const x = px + col - variant.anchor[0];
            const y = py + row - variant.anchor[1];
            if (x < 0 || y < 0 || x >= tier || y >= tier) continue;
            const index = y * tier + x;
            slotIndex[index] = slotNumber;
            shades[index] = shade;
          }
        }
      }
      return checkCelSpeckleGate(tier, tier, slotIndex, slots, shades, tier);
    };
    let reportIndex = 0;
    for (const action of actions) {
      for (let frameIndex = 0; frameIndex < frameCountFor(action, tier); frameIndex += 1) {
        const report = result.cel[reportIndex];
        reportIndex += 1;
        assert.ok(report, `${tier} ${action}.${frameIndex} cel report`);
        const measured = measureEmitted(action, frameIndex);
        assert.equal(report.tier, tier);
        assert.equal(report.specklePct, measured.specklePct, `${tier} ${action}.${frameIndex} specklePct`);
        assert.deepEqual(report.bandsPerSlot, measured.bandsPerSlot, `${tier} ${action}.${frameIndex} bandsPerSlot`);
      }
    }
    assert.equal(result.cel.length, reportIndex);
  }
});
