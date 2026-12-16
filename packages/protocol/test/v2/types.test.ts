import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ACTION_LIB_ID,
  ACTION_LIB_VERSION,
  BASE_ID,
  BODY_GUIDE_ORIGIN,
  BODY_GUIDE_SIZE,
  BODY_SLOTS,
  CANVAS_SIZE,
  COMPOSITOR_PASSES,
  EQUIPMENT_SLOTS,
  GENERIC_VFX_IDS,
  GROUND_Y,
  LAYER_GROUPS,
  POSE_VARIANTS,
  PRESET_ACTION_IDS,
  SLOT_ANCHORS,
  STANDING_HEIGHT,
  V2_ACTION_EXTENSION_SCHEMA_VERSION,
  V2_SCHEMA_VERSION,
} from '../../src/index.ts';
import type {
  ActionExtension,
  ActionExtensionSchemaVersion,
  ActionFrame,
  BodySlot,
  CharacterSlot,
  EquipmentSlot,
  GenericVfxId,
  Humanoid64Base,
  JointId,
  LayerGroup,
  OutlineStyle,
  PartRaster,
  Point2,
  PoseRaster,
  PoseVariant,
  PresetAction,
  PresetActionId,
  V2Bundle,
  V2Palette,
  V2Part,
  V2SchemaVersion,
} from '../../src/index.ts';

function assertDeepFrozen(value: unknown, label: string): void {
  if (value === null || typeof value !== 'object') return;
  assert.equal(Object.isFrozen(value), true, `${label} must be frozen`);
  if (Array.isArray(value)) {
    value.forEach((entry, index) => assertDeepFrozen(entry, `${label}[${index}]`));
    return;
  }
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    assertDeepFrozen(entry, `${label}.${key}`);
  }
}

test('v2 constants match the locked fixed-canvas vocabulary', () => {
  assert.equal(CANVAS_SIZE, 64);
  assert.equal(GROUND_Y, 50);
  assert.equal(BODY_GUIDE_SIZE, 32);
  assert.deepEqual(BODY_GUIDE_ORIGIN, [16, 18]);
  assert.equal(BASE_ID, 'humanoid-64');
  assert.equal(ACTION_LIB_VERSION, '1.0.0');
  assert.equal(ACTION_LIB_ID, 'humanoid-64-actions@1.0.0');
  assert.equal(STANDING_HEIGHT, 24);
  assert.equal(V2_SCHEMA_VERSION, 'pxs-gen/2.0');
  assert.equal(V2_ACTION_EXTENSION_SCHEMA_VERSION, 'pxs-action-ext/2.0');

  assert.deepEqual([...BODY_SLOTS], ['head', 'torso', 'bust', 'arms', 'legs']);
  assert.deepEqual(
    [...EQUIPMENT_SLOTS],
    ['hair', 'helmet', 'chest', 'arms_gear', 'legs_gear', 'cape', 'weapon', 'offhand'],
  );
  assert.deepEqual(
    [...LAYER_GROUPS],
    ['cape', 'legs', 'torso', 'bust', 'head', 'arms', 'offhand', 'weapon', 'vfx'],
  );
  assert.deepEqual(
    [...POSE_VARIANTS],
    [
      'default', 'idle_a', 'idle_b', 'walk_a', 'pass_a', 'walk_b', 'pass_b',
      'windup', 'strike', 'follow', 'thrust', 'guard_low', 'upward', 'back_swing',
    ],
  );
  assert.deepEqual(
    [...PRESET_ACTION_IDS],
    [
      'idle', 'walk', 'run', 'walk_exhausted', 'skid', 'jump', 'fall', 'roll',
      'guard', 'parry_recoil', 'hit', 'death',
      'attack', 'attack_unarmed', 'attack_sword_1', 'attack_sword_2', 'attack_sword_3',
      'attack_heavy', 'attack_heavy_1', 'attack_heavy_2', 'attack_heavy_spin',
      'attack_bow', 'attack_bow_1', 'attack_bow_2', 'attack_bow_3',
      'attack_staff', 'attack_polearm', 'attack_dual',
    ],
  );
  assert.deepEqual(
    [...GENERIC_VFX_IDS],
    [
      'vfx_slash_after', 'vfx_slash_arc', 'vfx_heavy_smash', 'vfx_arrow_shot',
      'vfx_cast_charge', 'vfx_cast_burst', 'vfx_punch_burst', 'vfx_lance_thrust',
      'vfx_dual_cross', 'vfx_sprint_legs', 'vfx_sprint_wind', 'vfx_roll_ball',
      'vfx_skid_dust', 'vfx_exhaust_sweat',
    ],
  );
  assert.deepEqual([...COMPOSITOR_PASSES], [
    'cape', 'body_merged', 'legs_gear', 'chest', 'vfx',
    'weapon', 'arms_merged', 'head_hair_merged', 'helmet', 'offhand',
  ]);
  assert.deepEqual(SLOT_ANCHORS, {
    cape: [0, -12],
    legs: [0, -5],
    torso: [0, -10],
    bust: [0, -10],
    arms: [0, -10],
    head: [0, -15],
    hair: [0, -15],
    helmet: [0, -15],
    chest: [0, -10],
    arms_gear: [0, -10],
    legs_gear: [0, -5],
    offhand: [-6, -9],
    weapon: [6, -9],
    vfx: [6, -11],
  });
});

test('v2 vocabulary constants are recursively frozen', () => {
  assertDeepFrozen(BODY_SLOTS, 'BODY_SLOTS');
  assertDeepFrozen(EQUIPMENT_SLOTS, 'EQUIPMENT_SLOTS');
  assertDeepFrozen(LAYER_GROUPS, 'LAYER_GROUPS');
  assertDeepFrozen(POSE_VARIANTS, 'POSE_VARIANTS');
  assertDeepFrozen(PRESET_ACTION_IDS, 'PRESET_ACTION_IDS');
  assertDeepFrozen(GENERIC_VFX_IDS, 'GENERIC_VFX_IDS');
  assertDeepFrozen(SLOT_ANCHORS, 'SLOT_ANCHORS');
  assertDeepFrozen(COMPOSITOR_PASSES, 'COMPOSITOR_PASSES');
  assertDeepFrozen(BODY_GUIDE_ORIGIN, 'BODY_GUIDE_ORIGIN');
});

test('normative v2 type declarations are exported with closed shapes', () => {
  const schema: V2SchemaVersion = 'pxs-gen/2.0';
  const extensionSchema: ActionExtensionSchemaVersion = 'pxs-action-ext/2.0';
  const bodySlot: BodySlot = 'head';
  const equipmentSlot: EquipmentSlot = 'weapon';
  const characterSlot: CharacterSlot = bodySlot;
  const layer: LayerGroup = 'cape';
  const pose: PoseVariant = 'back_swing';
  const presetId: PresetActionId = 'attack_dual';
  const outline: OutlineStyle = 'sel_out_unified';
  const point: Point2 = [32, 50];
  const joint: JointId = 'knee_r';
  const vfxId: GenericVfxId = 'vfx_slash_arc';

  const raster: PoseRaster = { grid: ['1'], anchor: [0, 0] };
  const partRaster: PartRaster = { default: raster, poses: { [pose]: raster } };
  const part: V2Part = {
    id: 'test-part',
    slot: characterSlot,
    raster: partRaster,
    hidesSlots: [equipmentSlot],
    attackOnly: false,
    vfxId,
  };
  const palette: V2Palette = {
    ramps: { steel: ['#112233'] },
    slotRamps: { head: 'steel' },
    vfxRamps: { [vfxId]: 'steel' },
    outline,
    ink: '#101010',
  };
  const frame: ActionFrame = { pose, durationMs: 100, dx: 0, dy: 0, flip: false };
  const extension: ActionExtension = {
    schemaVersion: extensionSchema,
    id: 'custom',
    name: 'Custom',
    loop: false,
    frames: [frame],
    layers: [layer],
  };
  const bundle: V2Bundle = {
    schemaVersion: schema,
    id: 'hero',
    base: BASE_ID,
    actionLib: ACTION_LIB_VERSION,
    palette,
    parts: { head: part },
    equipment: {},
    actionExtensions: [extension],
  };
  const preset: PresetAction = {
    id: presetId,
    name: 'Attack Dual',
    loop: false,
    tags: ['attack'],
    vfx: [vfxId],
    frames: [frame],
  };
  const base: Humanoid64Base = {
    id: BASE_ID,
    version: 1,
    canvas: 64,
    groundY: 50,
    bodyParts: {
      head: part,
      torso: part,
      bust: part,
      arms: part,
      legs: part,
    },
    poses: [...POSE_VARIANTS],
    layers: [...LAYER_GROUPS],
    slotAnchors: SLOT_ANCHORS,
    protectedJoints: {
      shoulder_l: [29, 32],
      shoulder_r: [35, 32],
      hip_l: [30, 42],
      hip_r: [34, 42],
    },
    protectedJointRules: {
      shoulder_l: { forbidden: ['cape'], conditional: ['arms'] },
      shoulder_r: { forbidden: ['cape'], conditional: ['arms'] },
      hip_l: { forbidden: ['cape'], conditional: ['legs'] },
      hip_r: { forbidden: ['cape'], conditional: ['legs'] },
    },
    joints: {
      neck: [32, 27],
      shoulder_l: [29, 32],
      shoulder_r: [35, 32],
      elbow_l: [27, 36],
      elbow_r: [37, 36],
      hip_l: [30, 42],
      hip_r: [34, 42],
      knee_l: [29, 46],
      knee_r: [35, 46],
    },
    jointAdjacency: [
      ['neck', 'shoulder_l'],
      ['neck', 'shoulder_r'],
      ['shoulder_l', 'elbow_l'],
      ['shoulder_r', 'elbow_r'],
      ['hip_l', 'knee_l'],
      ['hip_r', 'knee_r'],
      ['neck', 'hip_l'],
      ['neck', 'hip_r'],
    ],
    defaultRamps: {
      body_primary: ['#6b7280', '#374151'],
      body_shadow: ['#4b5563', '#1f2937'],
      body_skin: ['#d1a07a', '#9c6b4d'],
      body_skin_shadow: ['#b98362', '#7d503b'],
    },
    defaultSlotRamps: {
      head: 'body_skin',
      torso: 'body_primary',
      bust: 'body_primary',
      arms: 'body_skin',
      legs: 'body_primary',
    },
  };
  assert.equal(bundle.base, BASE_ID);
  assert.equal(preset.id, presetId);
  assert.deepEqual(base.joints.neck, [point[0], 27]);
  assert.equal(equipmentSlot, 'weapon');
  assert.equal(joint, 'knee_r');
});
