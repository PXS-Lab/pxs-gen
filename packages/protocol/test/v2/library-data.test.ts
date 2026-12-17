import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

import {
  ACTION_LIBRARY,
  BODY_SLOTS,
  EQUIPMENT_SLOTS,
  GENERIC_VFX_IDS,
  HUMANOID_64_BASE,
  LAYER_GROUPS,
  POSE_VARIANTS,
  PRESET_ACTION_IDS,
  SLOT_ANCHORS,
  type ActionFrame,
  type BodySlot,
  type JointId,
  type PoseVariant,
  type PresetActionId,
} from '../../src/index.ts';

interface TableRow {
  readonly id: PresetActionId;
  readonly frames: readonly string[];
  readonly dx: number;
  readonly dy: number;
  readonly loop: boolean;
  readonly vfx: readonly string[];
}

const NORMATIVE_TABLE: readonly TableRow[] = [
  { id: 'idle', frames: ['default/500', 'idle_a/500'], dx: 0, dy: 0, loop: true, vfx: [] },
  { id: 'walk', frames: ['walk_a/120', 'default/120', 'walk_b/120', 'default/120'], dx: 0, dy: 0, loop: true, vfx: ['vfx_sprint_legs', 'vfx_sprint_wind'] },
  { id: 'run', frames: ['walk_b/90', 'pass_b/90', 'walk_a/90', 'pass_a/90'], dx: 1, dy: -1, loop: true, vfx: ['vfx_sprint_legs', 'vfx_sprint_wind'] },
  { id: 'walk_exhausted', frames: ['walk_a/160', 'default/160', 'walk_b/180', 'default/200'], dx: 0, dy: 1, loop: true, vfx: ['vfx_exhaust_sweat'] },
  { id: 'skid', frames: ['pass_b/100', 'default/120', 'walk_a/140'], dx: -2, dy: 0, loop: true, vfx: ['vfx_skid_dust'] },
  { id: 'jump', frames: ['default/100', 'upward/120', 'follow/160', 'default/120'], dx: 0, dy: -6, loop: false, vfx: [] },
  { id: 'fall', frames: ['follow/180', 'default/200'], dx: 0, dy: 4, loop: false, vfx: [] },
  { id: 'roll', frames: ['pass_a/80', 'default/80', 'pass_b/80', 'default/100'], dx: -4, dy: 2, loop: false, vfx: ['vfx_roll_ball'] },
  { id: 'guard', frames: ['guard_low/300', 'default/100'], dx: 0, dy: 0, loop: true, vfx: [] },
  { id: 'parry_recoil', frames: ['back_swing/80', 'follow/100', 'default/160'], dx: -1, dy: 0, loop: false, vfx: [] },
  { id: 'hit', frames: ['default/70', 'follow/90', 'default/180'], dx: 2, dy: 0, loop: false, vfx: [] },
  { id: 'death', frames: ['default/100', 'follow/120', 'default/300'], dx: 0, dy: 6, loop: false, vfx: [] },
  { id: 'attack', frames: ['windup/120', 'strike/100', 'follow/140', 'default/180'], dx: 2, dy: 0, loop: false, vfx: ['vfx_slash_arc', 'vfx_slash_after'] },
  { id: 'attack_unarmed', frames: ['windup/100', 'strike/90', 'follow/120', 'default/160'], dx: 2, dy: 0, loop: false, vfx: ['vfx_punch_burst'] },
  { id: 'attack_sword_1', frames: ['back_swing/140', 'strike/100', 'follow/160', 'default/200'], dx: 2, dy: 0, loop: false, vfx: ['vfx_slash_arc', 'vfx_slash_after'] },
  { id: 'attack_sword_2', frames: ['windup/100', 'strike/90', 'thrust/120', 'follow/160', 'default/180'], dx: 3, dy: 0, loop: false, vfx: ['vfx_lance_thrust', 'vfx_slash_after'] },
  { id: 'attack_sword_3', frames: ['upward/120', 'strike/140', 'follow/120', 'default/200'], dx: 1, dy: -2, loop: false, vfx: ['vfx_slash_arc', 'vfx_slash_after'] },
  { id: 'attack_heavy', frames: ['windup/220', 'strike/180', 'follow/240', 'default/300'], dx: 2, dy: 1, loop: false, vfx: ['vfx_heavy_smash'] },
  { id: 'attack_heavy_1', frames: ['back_swing/180', 'strike/160', 'follow/200', 'default/280'], dx: 2, dy: 0, loop: false, vfx: ['vfx_heavy_smash'] },
  { id: 'attack_heavy_2', frames: ['upward/160', 'strike/200', 'follow/180', 'default/300'], dx: 1, dy: -2, loop: false, vfx: ['vfx_heavy_smash'] },
  { id: 'attack_heavy_spin', frames: ['windup/120', 'strike/120', 'follow/120', 'strike/120', 'default/240'], dx: 2, dy: 0, loop: false, vfx: ['vfx_slash_arc', 'vfx_slash_after'] },
  { id: 'attack_bow', frames: ['guard_low/200', 'thrust/120', 'follow/180', 'default/240'], dx: 1, dy: 0, loop: false, vfx: ['vfx_arrow_shot'] },
  { id: 'attack_bow_1', frames: ['windup/100', 'thrust/100', 'follow/160', 'default/220'], dx: 1, dy: 0, loop: false, vfx: ['vfx_arrow_shot'] },
  { id: 'attack_bow_2', frames: ['guard_low/160', 'thrust/120', 'follow/140', 'default/240'], dx: 1, dy: 0, loop: false, vfx: ['vfx_arrow_shot'] },
  { id: 'attack_bow_3', frames: ['upward/140', 'thrust/160', 'follow/180', 'default/260'], dx: 1, dy: -2, loop: false, vfx: ['vfx_arrow_shot'] },
  { id: 'attack_staff', frames: ['windup/180', 'thrust/140', 'follow/200', 'default/260'], dx: 2, dy: 0, loop: false, vfx: ['vfx_cast_charge', 'vfx_cast_burst'] },
  { id: 'attack_polearm', frames: ['windup/160', 'thrust/120', 'follow/180', 'default/260'], dx: 3, dy: 0, loop: false, vfx: ['vfx_lance_thrust'] },
  { id: 'attack_dual', frames: ['back_swing/100', 'strike/80', 'follow/80', 'strike/80', 'default/200'], dx: 2, dy: 0, loop: false, vfx: ['vfx_dual_cross', 'vfx_slash_after'] },
];

const GRID_HASHES: Readonly<Record<BodySlot, string>> = {
  head: 'edff761ee06f73452132e1dfc9f714c27cb51ece2064ba5043145ce881091b24',
  torso: '89682884bdef308317a89b93e55e927c6d3b36edc71fefb145f021dc8c1c19a2',
  bust: '3eb1c0cd92f33b652608d133c2299953d4b133cbd5849bf88e7a91a202f39086',
  arms: '79c2902c2c166aac0893589c1d1e9902385bc7d7a1c6ef8da19529ecfff7babc',
  legs: 'a2ed96d78f249f99aeb18af92a9916d8f7ebf2d797de80f808234a69eecf5030',
};

const GRID_DIMENSIONS: Readonly<Record<BodySlot, readonly [number, number, readonly [number, number]]>> = {
  head: [12, 10, [6, 9]],
  torso: [12, 9, [6, 7]],
  bust: [10, 7, [5, 6]],
  arms: [11, 8, [5, 8]],
  legs: [10, 9, [6, 4]],
};

const JOINT_COORDS: Readonly<Record<JointId, readonly [number, number]>> = {
  neck: [32, 27],
  shoulder_l: [29, 32],
  shoulder_r: [35, 32],
  elbow_l: [27, 36],
  elbow_r: [37, 36],
  hip_l: [30, 42],
  hip_r: [34, 42],
  knee_l: [29, 46],
  knee_r: [35, 46],
};

const ADJACENCY: readonly (readonly [JointId, JointId])[] = [
  ['neck', 'shoulder_l'],
  ['neck', 'shoulder_r'],
  ['shoulder_l', 'elbow_l'],
  ['shoulder_r', 'elbow_r'],
  ['hip_l', 'knee_l'],
  ['hip_r', 'knee_r'],
  ['neck', 'hip_l'],
  ['neck', 'hip_r'],
];

function humanize(id: string): string {
  return id.split('_').map((word) => `${word[0].toUpperCase()}${word.slice(1)}`).join(' ');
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

function gridHash(grid: readonly string[]): string {
  return createHash('sha256').update(grid.join('\n'), 'utf8').digest('hex');
}

test('ACTION_LIBRARY matches all 28 normative §2 action descriptors', () => {
  assert.deepEqual(Object.keys(ACTION_LIBRARY), [...PRESET_ACTION_IDS]);
  assert.equal(NORMATIVE_TABLE.length, 28);
  let totalFrames = 0;
  NORMATIVE_TABLE.forEach((row, index) => {
    assert.equal(row.id, PRESET_ACTION_IDS[index]);
    const action = ACTION_LIBRARY[row.id];
    assert.equal(action.id, row.id);
    assert.equal(action.name, humanize(row.id));
    assert.equal(action.loop, row.loop);
    assert.deepEqual(action.tags, index >= 12 ? ['attack'] : []);
    assert.deepEqual(action.vfx, row.vfx);
    assert.ok(action.vfx.every((vfxId) => (GENERIC_VFX_IDS as readonly string[]).includes(vfxId)));
    const expectedFrames: ActionFrame[] = row.frames.map((entry) => {
      const [pose, duration] = entry.split('/');
      return { pose: pose as PoseVariant, durationMs: Number(duration), dx: row.dx, dy: row.dy };
    });
    assert.deepEqual(action.frames, expectedFrames);
    for (const frame of action.frames) {
      assert.ok(Number.isInteger(frame.durationMs) && frame.durationMs >= 1 && frame.durationMs <= 1000);
      assert.ok(Number.isInteger(frame.dx) && frame.dx! >= -20 && frame.dx! <= 9);
      assert.ok(Number.isInteger(frame.dy) && frame.dy! >= -6 && frame.dy! <= 10);
      assert.ok((POSE_VARIANTS as readonly string[]).includes(frame.pose));
    }
    totalFrames += action.frames.length;
  });
  assert.equal(totalFrames, 105);
  assert.deepEqual(
    NORMATIVE_TABLE
      .filter((row) => !row.frames.some((entry) => entry.startsWith('default/')))
      .map((row) => row.id),
    ['run'],
  );
  assertDeepFrozen(ACTION_LIBRARY);
});

test('HUMANOID_64_BASE stores exact revised §3 grids, anchors and hashes', () => {
  assert.deepEqual(Object.keys(HUMANOID_64_BASE), [
    'id', 'version', 'canvas', 'groundY', 'bodyParts', 'poses', 'layers',
    'slotAnchors', 'protectedJoints', 'protectedJointRules', 'joints',
    'jointAdjacency', 'defaultRamps', 'defaultSlotRamps',
  ]);
  assert.equal(HUMANOID_64_BASE.id, 'humanoid-64');
  assert.equal(HUMANOID_64_BASE.version, 1);
  assert.equal(HUMANOID_64_BASE.canvas, 64);
  assert.equal(HUMANOID_64_BASE.groundY, 50);
  assert.deepEqual([...HUMANOID_64_BASE.poses], [...POSE_VARIANTS]);
  assert.deepEqual([...HUMANOID_64_BASE.layers], [...LAYER_GROUPS]);
  assert.deepEqual(HUMANOID_64_BASE.slotAnchors, SLOT_ANCHORS);

  assert.deepEqual(Object.keys(HUMANOID_64_BASE.bodyParts), [...BODY_SLOTS]);
  for (const slot of BODY_SLOTS) {
    const part = HUMANOID_64_BASE.bodyParts[slot];
    const [width, height, anchor] = GRID_DIMENSIONS[slot];
    const grid = part.raster.default.grid;
    assert.equal(part.id, slot);
    assert.equal(part.slot, slot);
    assert.deepEqual(part.raster.default.anchor, anchor);
    assert.equal(grid.length, height);
    assert.ok(grid.every((row) => row.length === width));
    assert.ok(grid.every((row) => /^[.12]+$/.test(row)));
    assert.equal(gridHash(grid), GRID_HASHES[slot], `${slot} grid hash`);
  }

  assert.deepEqual(HUMANOID_64_BASE.defaultRamps, {
    body_primary: ['#6b7280', '#374151'],
    body_shadow: ['#4b5563', '#1f2937'],
    body_skin: ['#d1a07a', '#9c6b4d'],
    body_skin_shadow: ['#b98362', '#7d503b'],
  });
  assert.deepEqual(HUMANOID_64_BASE.defaultSlotRamps, {
    head: 'body_skin',
    torso: 'body_primary',
    bust: 'body_primary',
    arms: 'body_skin',
    legs: 'body_primary',
  });
  for (const slot of BODY_SLOTS) {
    const ramp = HUMANOID_64_BASE.defaultRamps[
      HUMANOID_64_BASE.defaultSlotRamps[slot] as keyof typeof HUMANOID_64_BASE.defaultRamps
    ];
    const symbols = HUMANOID_64_BASE.bodyParts[slot].raster.default.grid
      .join('')
      .split('')
      .filter((symbol) => symbol === '1' || symbol === '2')
      .map(Number);
    assert.ok(symbols.every((symbol) => symbol <= ramp.length));
  }
  assertDeepFrozen(HUMANOID_64_BASE);
});

test('HUMANOID_64_BASE joints, adjacency and standing alpha invariants hold', () => {
  assert.deepEqual(HUMANOID_64_BASE.joints, JOINT_COORDS);
  assert.deepEqual(HUMANOID_64_BASE.jointAdjacency, ADJACENCY);
  assert.equal(HUMANOID_64_BASE.jointAdjacency.length, 8);
  assert.deepEqual(HUMANOID_64_BASE.protectedJoints, {
    shoulder_l: JOINT_COORDS.shoulder_l,
    shoulder_r: JOINT_COORDS.shoulder_r,
    hip_l: JOINT_COORDS.hip_l,
    hip_r: JOINT_COORDS.hip_r,
  });
  assert.deepEqual(Object.keys(HUMANOID_64_BASE.protectedJointRules), [
    'shoulder_l', 'shoulder_r', 'hip_l', 'hip_r',
  ]);
  for (const rule of Object.values(HUMANOID_64_BASE.protectedJointRules)) {
    assert.deepEqual(rule.forbidden, ['cape', 'weapon', 'offhand', 'vfx']);
    assert.ok(rule.conditional.length > 0);
    assert.ok(rule.conditional.every((layer) => (LAYER_GROUPS as readonly string[]).includes(layer)));
  }

  const alpha = new Set<string>();
  for (const slot of BODY_SLOTS) {
    const part = HUMANOID_64_BASE.bodyParts[slot];
    const grid = part.raster.default.grid;
    const [anchorX, anchorY] = part.raster.default.anchor;
    const slotAnchor = SLOT_ANCHORS[slot];
    grid.forEach((row, y) => {
      [...row].forEach((symbol, x) => {
        if (symbol === '.') return;
        const canvasX = 32 + slotAnchor[0] + x - anchorX;
        const canvasY = 50 + slotAnchor[1] + y - anchorY;
        assert.ok(canvasX >= 0 && canvasX < 64, `x ${canvasX}`);
        assert.ok(canvasY >= 0 && canvasY < 64, `y ${canvasY}`);
        alpha.add(`${canvasX},${canvasY}`);
      });
    });
  }
  assert.equal(alpha.size, 206);
  const xs = [...alpha].map((key) => Number(key.split(',')[0]));
  const ys = [...alpha].map((key) => Number(key.split(',')[1]));
  assert.deepEqual(
    [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    [26, 26, 37, 49],
  );

  const flood = (start: readonly [number, number]): Set<string> => {
    const seen = new Set<string>();
    const startKey = `${start[0]},${start[1]}`;
    if (!alpha.has(startKey)) return seen;
    const queue: Array<[number, number]> = [[start[0], start[1]]];
    seen.add(startKey);
    for (let index = 0; index < queue.length; index += 1) {
      const [x, y] = queue[index];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const next: [number, number] = [x + dx, y + dy];
        const key = `${next[0]},${next[1]}`;
        if (alpha.has(key) && !seen.has(key)) {
          seen.add(key);
          queue.push(next);
        }
      }
    }
    return seen;
  };

  const fromNeck = flood(JOINT_COORDS.neck);
  assert.equal(fromNeck.size, alpha.size);
  for (const [joint, coordinate] of Object.entries(JOINT_COORDS) as Array<[JointId, readonly [number, number]]>) {
    const key = `${coordinate[0]},${coordinate[1]}`;
    assert.ok(alpha.has(key), `${joint} must lie on standing alpha`);
    assert.ok(fromNeck.has(key), `${joint} must be in the single connected component`);
  }
  for (const [left, right] of ADJACENCY) {
    const a = JOINT_COORDS[left];
    const b = JOINT_COORDS[right];
    const seen = flood(a);
    assert.ok(seen.has(`${b[0]},${b[1]}`), `${left}-${right} must be 4-connected`);
    const neighbors = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .filter(([dx, dy]) => alpha.has(`${a[0] + dx},${a[1] + dy}`));
    assert.ok(neighbors.length > 0, `${left} needs an alpha neighbor`);
  }
  assert.equal(EQUIPMENT_SLOTS.length, 8);
});
