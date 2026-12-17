import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

import {
  ACTION_LIBRARY,
  BODY_SLOTS,
  EQUIPMENT_SLOTS,
  GENERIC_VFX_IDS,
  GENERIC_VFX_LIBRARY,
  HUMANOID_64_BASE,
  LAYER_GROUPS,
  POSE_VARIANTS,
  PRESET_ACTION_IDS,
  REQUIRED_LAYER_POSES,
  SLOT_ANCHORS,
  canonicalStringify,
  type ActionFrame,
  type BodySlot,
  type GenericVfxId,
  type JointId,
  type LayerGroup,
  type PoseRaster,
  type PoseVariant,
  type PresetActionId,
} from '../../src/index.ts';

interface TableRow {
  readonly id: PresetActionId;
  readonly loop: boolean;
  readonly frames: number;
  readonly vfx: readonly string[];
}

const NORMATIVE_TABLE: readonly TableRow[] = [
  { id: 'idle', loop: true, frames: 4, vfx: [] },
  { id: 'walk', loop: true, frames: 4, vfx: ['vfx_sprint_legs', 'vfx_sprint_wind'] },
  { id: 'run', loop: true, frames: 4, vfx: ['vfx_sprint_legs', 'vfx_sprint_wind'] },
  { id: 'walk_exhausted', loop: true, frames: 4, vfx: ['vfx_exhaust_sweat'] },
  { id: 'skid', loop: true, frames: 3, vfx: ['vfx_skid_dust'] },
  { id: 'jump', loop: false, frames: 4, vfx: [] },
  { id: 'fall', loop: false, frames: 2, vfx: [] },
  { id: 'roll', loop: false, frames: 6, vfx: ['vfx_roll_ball'] },
  { id: 'guard', loop: true, frames: 2, vfx: [] },
  { id: 'parry_recoil', loop: false, frames: 3, vfx: [] },
  { id: 'hit', loop: false, frames: 3, vfx: [] },
  { id: 'death', loop: false, frames: 4, vfx: [] },
  { id: 'attack', loop: false, frames: 4, vfx: ['vfx_slash_arc', 'vfx_slash_after'] },
  { id: 'attack_unarmed', loop: false, frames: 4, vfx: ['vfx_punch_burst'] },
  { id: 'attack_sword_1', loop: false, frames: 4, vfx: ['vfx_slash_arc', 'vfx_slash_after'] },
  { id: 'attack_sword_2', loop: false, frames: 5, vfx: ['vfx_lance_thrust', 'vfx_slash_after'] },
  { id: 'attack_sword_3', loop: false, frames: 4, vfx: ['vfx_slash_arc', 'vfx_slash_after'] },
  { id: 'attack_heavy', loop: false, frames: 4, vfx: ['vfx_heavy_smash'] },
  { id: 'attack_heavy_1', loop: false, frames: 4, vfx: ['vfx_heavy_smash'] },
  { id: 'attack_heavy_2', loop: false, frames: 4, vfx: ['vfx_heavy_smash'] },
  { id: 'attack_heavy_spin', loop: false, frames: 5, vfx: ['vfx_slash_arc', 'vfx_slash_after', 'vfx_heavy_smash'] },
  { id: 'attack_bow', loop: false, frames: 4, vfx: ['vfx_arrow_shot'] },
  { id: 'attack_bow_1', loop: false, frames: 4, vfx: ['vfx_arrow_shot'] },
  { id: 'attack_bow_2', loop: false, frames: 4, vfx: ['vfx_arrow_shot'] },
  { id: 'attack_bow_3', loop: false, frames: 4, vfx: ['vfx_arrow_shot'] },
  { id: 'attack_staff', loop: false, frames: 4, vfx: ['vfx_cast_charge', 'vfx_cast_burst'] },
  { id: 'attack_polearm', loop: false, frames: 4, vfx: ['vfx_lance_thrust'] },
  { id: 'attack_dual', loop: false, frames: 5, vfx: ['vfx_dual_cross', 'vfx_slash_after'] },
];

const GRID_HASHES: Readonly<Record<BodySlot, string>> = {
  head: 'b9a0a911f54e58a91931adae04cee1dc7b7646703c1348848e3950bcd424942b',
  torso: '8a49cbe32cbee4004844fdb4194a1dc3d941541f232d126ca9bfc91b6b452625',
  bust: 'f225f71056877555f1a6cd86b85a132f294dd24283bd86266303f0468b2fbd0f',
  arms: '6add977266b58480dcf8543b856881caa3ed3d17a9b13e5886394a50ed873f8a',
  legs: '0671f29a5fa1315f6999d0997569699c8b62f022e53797b65075fea220ec5b60',
};

const GRID_DIMENSIONS: Readonly<Record<BodySlot, readonly [number, number, readonly [number, number]]>> = {
  head: [12, 10, [6, 9]],
  torso: [12, 9, [6, 7]],
  bust: [12, 5, [6, 2]],
  legs: [14, 6, [7, 1]],
  arms: [19, 7, [9, 2]],
};

const REQUIRED_POSES: Readonly<Record<BodySlot, readonly PoseVariant[]>> = {
  head: [],
  torso: [],
  bust: ['follow', 'walk_a', 'walk_b', 'strike'],
  legs: ['walk_a', 'pass_a', 'walk_b', 'pass_b', 'strike'],
  arms: ['walk_a', 'walk_b', 'windup', 'strike', 'follow', 'thrust', 'guard_low', 'upward'],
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

function layersOf(frame: ActionFrame): Record<string, Record<string, unknown>> {
  return (frame.layers ?? {}) as Record<string, Record<string, unknown>>;
}

function variantOf(frame: ActionFrame, layer: LayerGroup): string | undefined {
  return layersOf(frame)[layer]?.variant as string | undefined;
}

function nonEmptyCells(raster: PoseRaster): Array<{ x: number; y: number; symbol: string }> {
  const cells: Array<{ x: number; y: number; symbol: string }> = [];
  raster.grid.forEach((row, y) => {
    [...row].forEach((symbol, x) => {
      if (symbol !== '.' && symbol !== ' ') cells.push({ x, y, symbol });
    });
  });
  return cells;
}

function placedCells(slot: BodySlot, raster: PoseRaster): Set<string> {
  const [slotX, slotY] = SLOT_ANCHORS[slot];
  const [anchorX, anchorY] = raster.anchor;
  const cells = new Set<string>();
  raster.grid.forEach((row, y) => {
    [...row].forEach((symbol, x) => {
      if (symbol === '.' || symbol === ' ') return;
      cells.add(`${32 + slotX + x - anchorX},${50 + slotY + y - anchorY}`);
    });
  });
  return cells;
}

test('ACTION_LIBRARY matches all 28 normative per-layer action descriptors', () => {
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
    assert.equal(action.frames.length, row.frames, `${row.id} frame count`);
    for (const frame of action.frames) {
      assert.ok(Number.isInteger(frame.durationMs) && frame.durationMs >= 1 && frame.durationMs <= 1000);
      assert.equal(typeof frame.layers, 'object');
      assert.ok(frame.layers !== null && !Array.isArray(frame.layers));
      for (const [layer, transform] of Object.entries(layersOf(frame))) {
        assert.ok((LAYER_GROUPS as readonly string[]).includes(layer), `${row.id} unknown layer ${layer}`);
        assert.ok(transform !== null && typeof transform === 'object');
        for (const key of Object.keys(transform)) {
          assert.ok(
            ['dx', 'dy', 'variant', 'hidden', 'partOverride'].includes(key),
            `${row.id} forbidden transform key ${key}`,
          );
        }
        if (transform.variant !== undefined) {
          assert.ok((POSE_VARIANTS as readonly string[]).includes(transform.variant as string));
        }
        if (transform.dx !== undefined) {
          assert.ok(Number.isInteger(transform.dx) && (transform.dx as number) >= -20 && (transform.dx as number) <= 9);
        }
        if (transform.dy !== undefined) {
          assert.ok(Number.isInteger(transform.dy) && (transform.dy as number) >= -6 && (transform.dy as number) <= 10);
        }
      }
    }
    totalFrames += action.frames.length;
  });
  assert.equal(totalFrames, 110);
  assert.deepEqual(
    NORMATIVE_TABLE
      .filter((row) => !ACTION_LIBRARY[row.id].frames.some((frame) => {
        const legs = layersOf(frame).legs;
        return legs !== undefined && (legs.variant === undefined || legs.variant === 'default');
      }))
      .map((row) => row.id),
    ['walk', 'run'],
  );
  assertDeepFrozen(ACTION_LIBRARY);
});

test('ACTION_LIBRARY choreography follows the §5.2 per-layer contract', () => {
  const frames = (id: PresetActionId): readonly ActionFrame[] => ACTION_LIBRARY[id].frames;
  const variants = (id: PresetActionId, layer: LayerGroup): Array<string | undefined> =>
    frames(id).map((frame) => variantOf(frame, layer));
  const overrides = (id: PresetActionId): Array<string | undefined> =>
    frames(id).map((frame) => layersOf(frame).vfx?.partOverride as string | undefined);

  assert.deepEqual(frames('idle').map((frame) => layersOf(frame).torso?.dy ?? 0), [0, 1, 0, 1]);
  assert.deepEqual(frames('idle').map((frame) => layersOf(frame).head?.dy ?? 0), [0, 1, 0, 1]);
  assert.deepEqual(frames('idle').map((frame) => layersOf(frame).arms?.dy ?? 0), [0, 1, 0, 1]);
  assert.deepEqual(variants('idle', 'weapon'), ['walk_b', 'walk_a', 'walk_b', 'walk_a']);
  assert.deepEqual(variants('idle', 'cape'), ['walk_b', 'walk_a', 'walk_b', 'walk_a']);
  assert.ok(frames('idle').every((frame) => variantOf(frame, 'legs') === undefined));

  assert.deepEqual(variants('walk', 'legs'), ['walk_a', 'pass_a', 'walk_b', 'pass_b']);
  assert.deepEqual(variants('walk', 'arms'), ['walk_a', undefined, 'walk_b', undefined]);
  assert.deepEqual(variants('walk', 'bust'), ['walk_a', undefined, 'walk_b', undefined]);
  for (const index of [1, 3]) {
    for (const layer of ['torso', 'head', 'arms', 'weapon', 'offhand', 'cape']) {
      assert.equal(layersOf(frames('walk')[index])[layer]?.dy, -1, `walk frame ${index} ${layer} bounce`);
    }
  }

  assert.ok(frames('run').every((frame) => {
    const layers = layersOf(frame);
    return ['torso', 'head', 'arms', 'bust'].every((layer) => layers[layer]?.dx === 2)
      && layers.legs?.dx === 2;
  }));
  assert.deepEqual(frames('run').map((frame) => layersOf(frame).torso?.dy ?? 0), [0, -1, 0, -1]);
  assert.deepEqual(variants('run', 'legs'), ['pass_a', 'walk_b', 'pass_b', 'walk_a']);
  assert.deepEqual(overrides('run'), ['vfx_sprint_legs', 'vfx_sprint_wind', 'vfx_sprint_legs', 'vfx_sprint_wind']);

  assert.ok(frames('walk_exhausted').every((frame) => {
    const layers = layersOf(frame);
    return ['torso', 'head', 'arms'].every((layer) => layers[layer]?.dy === 1);
  }));
  assert.ok(frames('walk_exhausted').every((frame) => frame.durationMs >= 160 && frame.durationMs <= 200));
  assert.deepEqual(overrides('walk_exhausted'), [undefined, undefined, 'vfx_exhaust_sweat', 'vfx_exhaust_sweat']);

  assert.ok(frames('skid').every((frame) => {
    const layers = layersOf(frame);
    return ['torso', 'head', 'arms', 'legs'].every((layer) => layers[layer]?.dx === -2);
  }));
  assert.deepEqual(variants('skid', 'legs'), ['pass_b', undefined, 'walk_a']);
  assert.deepEqual(overrides('skid'), ['vfx_skid_dust', 'vfx_skid_dust', undefined]);

  assert.deepEqual(frames('jump').map((frame) => layersOf(frame).torso?.dy ?? 0), [1, -6, -6, 0]);
  assert.deepEqual(variants('jump', 'arms'), [undefined, 'upward', 'upward', undefined]);
  assert.equal(layersOf(frames('jump')[2]).cape?.dy, -6);
  assert.equal(variantOf(frames('jump')[3], 'legs'), 'strike');

  assert.ok(frames('fall').every((frame) => {
    const layers = layersOf(frame);
    return layers.torso?.dy === 4 && variantOf(frame, 'arms') === 'upward' && layers.cape?.dy === 3;
  }));
  assert.notEqual(canonicalStringify(frames('fall')[0]), canonicalStringify(frames('fall')[1]));

  for (const index of [1, 2, 3, 4]) {
    for (const layer of ['torso', 'head', 'arms', 'bust', 'legs']) {
      assert.equal(layersOf(frames('roll')[index])[layer]?.hidden, true, `roll frame ${index} ${layer} hidden`);
    }
  }
  assert.deepEqual(
    frames('roll').slice(1, 5).map((frame) => variantOf(frame, 'vfx')),
    ['walk_a', 'pass_a', 'walk_b', 'pass_b'],
  );
  assert.ok(frames('roll').slice(1, 5).every((frame) => layersOf(frame).vfx?.dy === 2));
  assert.equal(variantOf(frames('roll')[0], 'arms'), 'guard_low');
  assert.equal(layersOf(frames('roll')[0]).torso?.dy, 1);
  assert.equal(variantOf(frames('roll')[5], 'arms'), 'guard_low');
  assert.equal(layersOf(frames('roll')[5]).torso?.dy, 1);
  assert.ok(frames('roll').slice(1, 5).every((frame) => layersOf(frame).vfx?.partOverride === 'vfx_roll_ball'));

  assert.ok(frames('guard').every((frame) => {
    const layers = layersOf(frame);
    return variantOf(frame, 'arms') === 'guard_low' && layers.weapon?.dx === -1 &&
      layers.weapon?.dy === -1 && layers.offhand?.dx === 2 && variantOf(frame, 'legs') === undefined;
  }));

  assert.ok(frames('parry_recoil').every((frame) => {
    const layers = layersOf(frame);
    return ['torso', 'head', 'arms', 'legs'].every((layer) => layers[layer]?.dx === -1);
  }));
  assert.deepEqual(variants('parry_recoil', 'weapon'), ['back_swing', 'follow', undefined]);
  assert.deepEqual(variants('parry_recoil', 'arms'), ['guard_low', undefined, undefined]);

  assert.ok(frames('hit').every((frame) => {
    const layers = layersOf(frame);
    return ['torso', 'head', 'arms', 'legs'].every((layer) => layers[layer]?.dx === 2);
  }));
  assert.deepEqual(variants('hit', 'arms'), ['guard_low', undefined, undefined]);
  assert.equal(variantOf(frames('hit')[0], 'bust'), 'follow');
  assert.equal(variantOf(frames('hit')[1], 'bust'), 'follow');

  assert.deepEqual(frames('death').map((frame) => layersOf(frame).torso?.dy ?? 0), [0, 2, 4, 6]);
  assert.deepEqual(frames('death').map((frame) => layersOf(frame).torso?.dx ?? 0), [-2, -3, -3, -5]);
  assert.equal(layersOf(frames('death')[3]).legs?.hidden, true);
  assert.equal(layersOf(frames('death')[3]).head?.dx, -6);
  assert.equal(layersOf(frames('death')[3]).head?.dy, 7);
  assert.equal(variantOf(frames('death')[3], 'arms'), 'guard_low');
  assert.ok(frames('death').every((frame) => {
    const weapon = layersOf(frame).weapon;
    return !weapon || weapon.variant === undefined || weapon.variant === 'default';
  }));

  for (const id of ['attack', 'attack_unarmed'] as const) {
    assert.deepEqual(variants(id, 'arms'), ['windup', 'strike', 'follow', undefined]);
    assert.equal(variantOf(frames(id)[1], 'legs'), 'strike');
  }
  assert.ok(overrides('attack').includes('vfx_slash_arc'));
  assert.ok(overrides('attack').includes('vfx_slash_after'));
  assert.ok(overrides('attack_unarmed').includes('vfx_punch_burst'));

  assert.deepEqual(variants('attack_sword_1', 'weapon'), ['back_swing', 'strike', 'follow', undefined]);
  assert.ok(['windup', 'back_swing'].includes(variantOf(frames('attack_sword_2')[0], 'weapon')!));
  assert.ok(['strike', 'thrust'].includes(variantOf(frames('attack_sword_2')[1], 'weapon')!));
  assert.ok(['follow', 'thrust'].includes(variantOf(frames('attack_sword_2')[2], 'weapon')!));
  assert.equal(variantOf(frames('attack_sword_2')[4], 'weapon'), undefined);
  assert.ok(overrides('attack_sword_2').includes('vfx_lance_thrust'));
  assert.ok(overrides('attack_sword_2').includes('vfx_slash_after'));
  assert.equal(variantOf(frames('attack_sword_3')[0], 'arms'), 'upward');
  assert.equal(layersOf(frames('attack_sword_3')[0]).torso?.dy, -2);
  assert.equal(variantOf(frames('attack_sword_3')[3], 'weapon'), undefined);

  for (const id of ['attack_heavy', 'attack_heavy_1', 'attack_heavy_2', 'attack_heavy_spin'] as const) {
    assert.ok(frames(id)[0].durationMs >= 160 && frames(id)[0].durationMs <= 220, `${id} slow windup`);
    assert.ok(['windup', 'back_swing', 'upward'].includes(variantOf(frames(id)[0], 'weapon')!));
    assert.ok(frames(id).some((frame) => variantOf(frame, 'weapon') !== undefined));
  }
  for (const id of ['attack_heavy', 'attack_heavy_1', 'attack_heavy_2'] as const) {
    const impactIndex = frames(id).findIndex((frame) => variantOf(frame, 'weapon') === 'strike');
    assert.ok(impactIndex >= 0);
    assert.equal(layersOf(frames(id)[impactIndex]).torso?.dy, 1, `${id} impact dy +1`);
    assert.ok(frames(id)[impactIndex].durationMs >= 80 && frames(id)[impactIndex].durationMs <= 120);
    assert.ok(overrides(id).includes('vfx_heavy_smash'));
  }
  assert.deepEqual(variants('attack_heavy_spin', 'weapon'), ['windup', 'strike', 'follow', 'strike', undefined]);
  const spinStrikeIndices = frames('attack_heavy_spin')
    .map((frame, index) => (variantOf(frame, 'weapon') === 'strike' ? index : -1))
    .filter((index) => index >= 0);
  assert.deepEqual(spinStrikeIndices, [1, 3]);
  assert.ok(overrides('attack_heavy_spin').includes('vfx_heavy_smash'));
  for (const index of spinStrikeIndices) {
    const frame = frames('attack_heavy_spin')[index];
    assert.equal(layersOf(frame).torso?.dy, 1, `attack_heavy_spin strike ${index} dy +1`);
    assert.ok(frame.durationMs >= 80 && frame.durationMs <= 120);
    assert.equal(overrides('attack_heavy_spin')[index], 'vfx_heavy_smash', `attack_heavy_spin strike ${index} vfx`);
  }

  for (const id of ['attack_bow', 'attack_bow_1', 'attack_bow_2', 'attack_bow_3'] as const) {
    assert.ok(['guard_low', 'windup', 'upward'].includes(variants(id, 'arms')[0]!));
    assert.ok(variants(id, 'arms').includes('thrust'));
    assert.ok(variants(id, 'weapon').includes('thrust'));
    const releaseIndex = frames(id).findIndex((frame) => variantOf(frame, 'arms') === 'thrust');
    assert.ok(releaseIndex >= 0);
    assert.equal(overrides(id)[releaseIndex], 'vfx_arrow_shot');
    assert.ok(frames(id)[releaseIndex].durationMs >= 80 && frames(id)[releaseIndex].durationMs <= 120);
  }

  for (const id of ['attack_staff', 'attack_polearm'] as const) {
    assert.deepEqual(variants(id, 'arms'), ['windup', 'thrust', 'follow', undefined]);
    assert.equal(variantOf(frames(id)[1], 'weapon'), 'thrust');
    assert.equal(layersOf(frames(id)[1]).weapon?.dx, 3);
  }
  assert.deepEqual(overrides('attack_staff'), ['vfx_cast_charge', 'vfx_cast_burst', undefined, undefined]);
  assert.ok(overrides('attack_polearm').includes('vfx_lance_thrust'));

  assert.equal(variantOf(frames('attack_dual')[2], 'offhand'), 'strike');
  assert.ok(overrides('attack_dual').includes('vfx_dual_cross'));
  assert.ok(overrides('attack_dual').includes('vfx_slash_after'));
  assert.ok(variants('attack_dual', 'weapon').some((variant) => variant === 'strike'));
  assert.ok(variants('attack_dual', 'weapon').some((variant) => variant === 'follow'));
});

test('ACTION_LIBRARY equipment layers follow torso motion and hide with the roll', () => {
  const frameList = (id: PresetActionId): readonly ActionFrame[] => ACTION_LIBRARY[id].frames;
  for (const layer of ['weapon', 'offhand', 'cape'] as const) {
    // weapon/cape invert the walk pose phase with a 1px torso-relative trail so the
    // idle bob clears the protected hip/shoulder joints on every shipped bundle.
    const expected = layer === 'offhand' ? [0, 1, 0, 1] : [-1, 1, -1, 1];
    assert.deepEqual(
      frameList('idle').map((frame) => (layersOf(frame)[layer]?.dy as number | undefined) ?? 0),
      expected,
      `idle ${layer} bob`,
    );
    assert.deepEqual(
      frameList('walk_exhausted').map((frame) => (layersOf(frame)[layer]?.dy as number | undefined) ?? 0),
      [1, 1, 1, 1],
      `walk_exhausted ${layer} bob`,
    );
  }
  for (const id of ['jump', 'fall'] as const) {
    for (const frame of frameList(id)) {
      const torsoDy = (layersOf(frame).torso?.dy as number | undefined) ?? 0;
      for (const layer of ['weapon', 'offhand']) {
        assert.equal((layersOf(frame)[layer]?.dy as number | undefined) ?? 0, torsoDy, `${id} ${layer} follows torso`);
      }
      const capeDy = (layersOf(frame).cape?.dy as number | undefined) ?? 0;
      assert.ok(Math.abs(capeDy - torsoDy) <= 1, `${id} cape stays attached near torso`);
    }
  }
  for (const frame of frameList('death')) {
    const torso = layersOf(frame).torso;
    for (const layer of ['offhand', 'cape']) {
      assert.equal(layersOf(frame)[layer]?.dx, torso?.dx, `death ${layer} dx follows torso`);
      assert.equal(layersOf(frame)[layer]?.dy ?? 0, (torso?.dy as number | undefined) ?? 0, `death ${layer} dy follows torso`);
    }
  }
  for (const index of [1, 2, 3, 4]) {
    for (const layer of ['weapon', 'offhand', 'cape']) {
      assert.equal(layersOf(frameList('roll')[index])[layer]?.hidden, true, `roll frame ${index} ${layer} hidden`);
    }
  }
  for (const id of PRESET_ACTION_IDS) {
    for (const [index, frame] of frameList(id).entries()) {
      const layers = layersOf(frame);
      const torso = layers.torso;
      if (torso?.hidden === true) continue;
      const tdx = (torso?.dx as number | undefined) ?? 0;
      const tdy = (torso?.dy as number | undefined) ?? 0;
      for (const layer of ['weapon', 'offhand', 'cape']) {
        const transform = layers[layer];
        if (tdx !== 0) assert.notEqual(transform?.dx, undefined, `${id} frame ${index} ${layer} dx attached`);
        if (tdy !== 0) assert.notEqual(transform?.dy, undefined, `${id} frame ${index} ${layer} dy attached`);
      }
    }
  }
});

test('ACTION_LIBRARY satisfies L2-L6 invariants and all 14 generic VFX are declared and used', () => {
  const whitelist: Readonly<Record<LayerGroup, ReadonlySet<string>>> = {
    head: new Set(['default']),
    torso: new Set(['default']),
    legs: new Set(['default', 'walk_a', 'pass_a', 'walk_b', 'pass_b', 'strike']),
    arms: new Set(['default', 'walk_a', 'walk_b', 'windup', 'strike', 'follow', 'thrust', 'guard_low', 'upward']),
    bust: new Set(['default', 'follow', 'walk_a', 'walk_b', 'strike']),
    cape: new Set(POSE_VARIANTS),
    offhand: new Set(POSE_VARIANTS),
    weapon: new Set(POSE_VARIANTS),
    vfx: new Set(POSE_VARIANTS),
  };
  const declared = new Set<string>();
  const used = new Set<string>();
  const choreography = new Set<string>();
  for (const id of PRESET_ACTION_IDS) {
    const action = ACTION_LIBRARY[id];
    for (const vfxId of action.vfx) declared.add(vfxId);
    let legsRecovery = false;
    let attackWeaponVariant = false;
    for (const [index, frame] of action.frames.entries()) {
      for (const layer of LAYER_GROUPS) {
        const transform = layersOf(frame)[layer];
        if (!transform) continue;
        if (transform.variant !== undefined) {
          assert.ok(
            whitelist[layer].has(transform.variant as string),
            `${id} frame ${index} layer ${layer} variant ${String(transform.variant)}`,
          );
          if (layer === 'head' || layer === 'torso') {
            assert.fail(`${id} frame ${index} layer ${layer} must not declare variant`);
          }
        }
      }
      const legs = layersOf(frame).legs;
      if (legs !== undefined && (legs.variant === undefined || legs.variant === 'default')) legsRecovery = true;
      if (layersOf(frame).weapon?.variant !== undefined && layersOf(frame).weapon?.variant !== 'default') {
        attackWeaponVariant = true;
      }
      const override = layersOf(frame).vfx?.partOverride;
      if (override !== undefined && override !== null) {
        assert.ok((GENERIC_VFX_IDS as readonly string[]).includes(override as string));
        assert.ok(action.vfx.includes(override as GenericVfxId), `${id} frame ${index} override listed`);
        used.add(override as string);
      }
    }
    if (id !== 'run' && id !== 'walk') assert.equal(legsRecovery, true, `${id} legs recovery frame`);
    if (action.tags.includes('attack')) {
      assert.equal(attackWeaponVariant, true, `${id} attack weapon variant`);
    }
    const canonical = canonicalStringify(action.frames);
    assert.ok(!choreography.has(canonical), `${id} choreography is unique`);
    choreography.add(canonical);
  }
  assert.deepEqual([...declared].sort(), [...GENERIC_VFX_IDS].sort());
  assert.deepEqual([...used].sort(), [...GENERIC_VFX_IDS].sort());
});

test('HUMANOID_64_BASE stores faithful v2 grids, anchors, poses and hashes', () => {
  assert.deepEqual(Object.keys(HUMANOID_64_BASE), [
    'id', 'version', 'canvas', 'groundY', 'bodyParts', 'poses', 'layers',
    'slotAnchors', 'protectedJoints', 'protectedJointRules', 'joints',
    'jointAdjacency', 'defaultRamps', 'defaultSlotRamps',
  ]);
  assert.equal(HUMANOID_64_BASE.id, 'humanoid-64');
  assert.equal(HUMANOID_64_BASE.version, 2);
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
    assert.equal(grid.length, height, `${slot} height`);
    assert.ok(grid.every((row) => row.length === width), `${slot} width`);
    assert.ok(grid.every((row) => /^[.#1-6]+$/.test(row)), `${slot} symbols`);
    assert.equal(gridHash(grid), GRID_HASHES[slot], `${slot} grid hash`);

    const poses = part.raster.poses ?? {};
    assert.deepEqual(Object.keys(poses).sort(), [...REQUIRED_POSES[slot]].sort(), `${slot} pose keys`);
    for (const pose of Object.values(poses)) {
      assert.equal(pose.grid.length, height, `${slot} pose height`);
      assert.ok(pose.grid.every((row) => row.length === width), `${slot} pose width`);
      assert.deepEqual(pose.anchor, anchor, `${slot} pose anchor`);
      assert.ok(pose.grid.every((row) => /^[.#1-6]+$/.test(row)), `${slot} pose symbols`);
    }

    const tiers = new Set([...grid.join('')].filter((symbol) => symbol !== '.' && symbol !== ' '));
    assert.ok(tiers.size >= 3, `${slot} default grid must use at least three non-transparent tiers`);
  }

  assert.deepEqual(HUMANOID_64_BASE.defaultRamps, {
    body_primary: ['#374151', '#6b7280', '#a8b3c1'],
    body_shadow: ['#1f2937', '#4b5563', '#7c8a9c'],
    body_skin: ['#9c6b4d', '#d1a07a', '#f2d3b6'],
    body_skin_shadow: ['#7d503b', '#b98362', '#dcb08f'],
    vfx: ['#6f9fb5', '#bfe7f5', '#f4fbff'],
  });
  assert.deepEqual(HUMANOID_64_BASE.defaultSlotRamps, {
    head: 'body_skin',
    torso: 'body_primary',
    bust: 'body_primary',
    arms: 'body_skin',
    legs: 'body_primary',
  });
  for (const ramp of Object.values(HUMANOID_64_BASE.defaultRamps)) {
    assert.equal(ramp.length, 3);
    const luma = (hex: string): number => {
      const r = Number.parseInt(hex.slice(1, 3), 16);
      const g = Number.parseInt(hex.slice(3, 5), 16);
      const b = Number.parseInt(hex.slice(5, 7), 16);
      return (299 * r + 587 * g + 114 * b) / 1000;
    };
    assert.ok(luma(ramp[0]) < luma(ramp[1]) && luma(ramp[1]) < luma(ramp[2]));
  }
  assertDeepFrozen(HUMANOID_64_BASE);
});

test('HUMANOID_64_BASE default grids satisfy the §5.1 structural constraints', () => {
  const head = HUMANOID_64_BASE.bodyParts.head.raster.default.grid;
  assert.ok(head.join('').split('#').length - 1 >= 2, 'head has at least two # eye cells');
  for (const tier of ['1', '2', '3']) assert.ok(head.join('').includes(tier), `head uses skin tier ${tier}`);
  assert.match(head.slice(0, 3).join(''), /[34]/, 'head forehead uses 3/4 highlight band');
  assert.match(head.slice(-2).join(''), /1/, 'head jaw uses 1 dark band');

  const torso = HUMANOID_64_BASE.bodyParts.torso.raster.default.grid;
  const topWidth = [...torso[0]].filter((symbol) => symbol !== '.').length;
  const widest = Math.max(...torso.map((row) => [...row].filter((symbol) => symbol !== '.').length));
  assert.ok(topWidth < widest, 'torso row 0 is narrower than widest row');

  const bust = HUMANOID_64_BASE.bodyParts.bust;
  assert.equal(bust.raster.default.grid.length, 5);
  for (const pose of Object.values(bust.raster.poses ?? {})) {
    assert.equal(pose.grid.length, 5);
    assert.ok(pose.grid.every((row) => row.length === 12));
  }

  const legsRaster = HUMANOID_64_BASE.bodyParts.legs.raster.default;
  let gapRows = 0;
  for (const row of legsRaster.grid) {
    const symbols = [...row];
    const leftmost = symbols.findIndex((symbol) => symbol !== '.');
    const rightmost = symbols.length - 1 - [...symbols].reverse().findIndex((symbol) => symbol !== '.');
    if (leftmost < 0 || rightmost <= leftmost) continue;
    let maxGap = 0;
    let run = 0;
    for (let index = leftmost; index <= rightmost; index += 1) {
      if (symbols[index] === '.') {
        run += 1;
        maxGap = Math.max(maxGap, run);
      } else {
        run = 0;
      }
    }
    if (maxGap >= 2) gapRows += 1;
  }
  assert.ok(gapRows >= 4, 'legs default has a 2-column gap across at least 4 rows');
  const legCells = [...placedCells('legs', legsRaster)].map((key) => Number(key.split(',')[1]));
  assert.equal(Math.max(...legCells), 49, 'legs feet bottom lands on y=49');

  const armsGrid = HUMANOID_64_BASE.bodyParts.arms.raster.default.grid;
  for (const row of armsGrid) {
    for (let col = 3; col <= 14; col += 1) {
      assert.equal(row[col], '.', `arms default center column ${col} is transparent`);
    }
  }
  const armColumns = new Set<number>();
  armsGrid.forEach((row) => {
    [...row].forEach((symbol, col) => {
      if (symbol !== '.') armColumns.add(col);
    });
  });
  const leftColumns = [...armColumns].filter((col) => col < 3);
  const rightColumns = [...armColumns].filter((col) => col > 14);
  assert.ok(leftColumns.length >= 2, 'left arm is at least 2 columns wide');
  assert.ok(rightColumns.length >= 2, 'right arm is at least 2 columns wide');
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
    const raster = HUMANOID_64_BASE.bodyParts[slot].raster.default;
    for (const key of placedCells(slot, raster)) alpha.add(key);
  }
  const xs = [...alpha].map((key) => Number(key.split(',')[0]));
  const ys = [...alpha].map((key) => Number(key.split(',')[1]));
  assert.ok(Math.min(...xs) >= 0 && Math.max(...xs) < 64);
  assert.ok(Math.min(...ys) >= 0 && Math.max(...ys) < 64);

  for (const [joint, coordinate] of Object.entries(JOINT_COORDS) as Array<[JointId, readonly [number, number]]>) {
    assert.ok(alpha.has(`${coordinate[0]},${coordinate[1]}`), `${joint} lies on standing alpha`);
  }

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
  for (const [joint, coordinate] of Object.entries(JOINT_COORDS) as Array<[JointId, readonly [number, number]]>) {
    assert.ok(fromNeck.has(`${coordinate[0]},${coordinate[1]}`), `${joint} is connected to neck`);
  }
  for (const [left, right] of ADJACENCY) {
    const a = JOINT_COORDS[left];
    const b = JOINT_COORDS[right];
    assert.ok(flood(a).has(`${b[0]},${b[1]}`), `${left}-${right} must be 4-connected`);
  }
  assert.equal(EQUIPMENT_SLOTS.length, 8);
});

test('GENERIC_VFX_LIBRARY ships 14 MIT-original noOutline VFX parts', () => {
  assert.deepEqual(Object.keys(GENERIC_VFX_LIBRARY), [...GENERIC_VFX_IDS]);
  for (const vfxId of GENERIC_VFX_IDS) {
    const part = GENERIC_VFX_LIBRARY[vfxId];
    assert.equal(part.id, vfxId);
    assert.equal(part.slot, 'vfx');
    assert.equal(part.vfxId, vfxId);
    assert.equal(part.noOutline, true);
    const rasters = [part.raster.default, ...Object.values(part.raster.poses ?? {})];
    for (const raster of rasters) {
      assert.ok(raster.grid.length >= 1 && raster.grid.length <= 64);
      const width = raster.grid[0].length;
      assert.ok(width >= 1 && width <= 64);
      assert.ok(raster.grid.every((row) => row.length === width));
      assert.ok(raster.grid.every((row) => /^[.#1-6vV ]+$/.test(row)));
      assert.ok(raster.anchor[0] >= 0 && raster.anchor[0] < width);
      assert.ok(raster.anchor[1] >= 0 && raster.anchor[1] < raster.grid.length);
      assert.ok(nonEmptyCells(raster).length > 0);
    }
  }
  assert.deepEqual(
    Object.keys(GENERIC_VFX_LIBRARY.vfx_roll_ball.raster.poses ?? {}).sort(),
    ['pass_a', 'pass_b', 'walk_a', 'walk_b'],
  );
  assertDeepFrozen(GENERIC_VFX_LIBRARY);
});

test('REQUIRED_LAYER_POSES is derived from ACTION_LIBRARY in POSE_VARIANTS order', () => {
  const expected: Record<string, Set<string>> = Object.fromEntries(
    LAYER_GROUPS.map((layer) => [layer, new Set<string>()]),
  );
  for (const id of PRESET_ACTION_IDS) {
    for (const frame of ACTION_LIBRARY[id].frames) {
      for (const [layer, transform] of Object.entries(layersOf(frame))) {
        if (transform.hidden === true) continue;
        if (typeof transform.variant === 'string' && transform.variant !== 'default') {
          expected[layer].add(transform.variant);
        }
      }
    }
  }
  for (const layer of LAYER_GROUPS) {
    const wanted = POSE_VARIANTS.filter((pose) => pose !== 'default' && expected[layer].has(pose));
    assert.deepEqual([...REQUIRED_LAYER_POSES[layer]], wanted, `${layer} required poses`);
    const indexes = REQUIRED_LAYER_POSES[layer].map((pose) => POSE_VARIANTS.indexOf(pose));
    assert.deepEqual(indexes, [...indexes].sort((a, b) => a - b));
  }
  assert.deepEqual([...REQUIRED_LAYER_POSES.head], []);
  assert.deepEqual([...REQUIRED_LAYER_POSES.torso], []);
  for (const pose of REQUIRED_POSES.legs) assert.ok(REQUIRED_LAYER_POSES.legs.includes(pose));
  for (const pose of REQUIRED_POSES.arms) assert.ok(REQUIRED_LAYER_POSES.arms.includes(pose));
  for (const pose of REQUIRED_POSES.bust) assert.ok(REQUIRED_LAYER_POSES.bust.includes(pose));
  assert.deepEqual([...REQUIRED_LAYER_POSES.vfx], ['walk_a', 'pass_a', 'walk_b', 'pass_b']);
});
