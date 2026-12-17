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
  GENERIC_VFX_LIBRARY,
  GROUND_Y,
  LAYER_GROUPS,
  POSE_VARIANTS,
  PRESET_ACTION_IDS,
  REQUIRED_LAYER_POSES,
  SLOT_ANCHORS,
  STANDING_HEIGHT,
  V2_ACTION_EXTENSION_SCHEMA_VERSION,
  V2_SCHEMA_VERSION,
  createHumanoid64WhiteboxBundle,
  hashBytes,
  validateV2Bundle,
} from '../../src/index.ts';
import type {
  ActionExtension,
  ActionExtensionSchemaVersion,
  ActionFrame,
  BodySlot,
  CharacterSlot,
  ColorRamp,
  EquipmentSlot,
  GenericVfxId,
  Humanoid64Base,
  JointId,
  LayerGroup,
  LayerTransform,
  OutlineStyle,
  PaletteMaterial,
  PartRaster,
  Point2,
  PoseRaster,
  PoseVariant,
  PresetAction,
  PresetActionId,
  RampTier,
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
  assert.equal(ACTION_LIB_VERSION, '2.0.0');
  assert.equal(ACTION_LIB_ID, 'humanoid-64-actions@2.0.0');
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
  assertDeepFrozen(REQUIRED_LAYER_POSES, 'REQUIRED_LAYER_POSES');
  assertDeepFrozen(GENERIC_VFX_LIBRARY, 'GENERIC_VFX_LIBRARY');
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
  const tier: RampTier = 'highlight';
  const material: PaletteMaterial = 'skin';
  const ramp3: ColorRamp = ['#112233', '#334455', '#556677'];
  const ramp6: ColorRamp = ['#000000', '#111111', '#222222', '#333333', '#444444', '#555555'];

  const raster: PoseRaster = { grid: ['1#'], anchor: [0, 0] };
  const partRaster: PartRaster = { default: raster, poses: { [pose]: raster } };
  const part: V2Part = {
    id: 'test-part',
    slot: characterSlot,
    raster: partRaster,
    hidesHair: false,
    noOutline: false,
    attackOnly: false,
    vfxId,
    symbols: { '2': material },
  };
  const palette: V2Palette = {
    ramps: { steel: ramp3, deep_steel: ramp6 },
    materials: { skin: 'steel' },
    slotRamps: { head: 'steel' },
    vfxRamps: { [vfxId]: 'steel' },
    outline,
    ink: '#101010',
  };
  const transform: LayerTransform = {
    dx: 1,
    dy: -1,
    variant: pose,
    hidden: false,
    partOverride: null,
  };
  const frame: ActionFrame = { durationMs: 100, layers: { cape: transform, head: { variant: 'default' } } };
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
    version: 2,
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
      body_primary: ramp3,
      body_shadow: ramp3,
      body_skin: ramp3,
      body_skin_shadow: ramp3,
      vfx: ramp3,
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
  assert.equal(tier, 'highlight');
  assert.equal(ramp3.length, 3);
  assert.equal(ramp6.length, 6);
});

test('hashBytes implements FNV-1a 64-bit over raw bytes as lowercase 16-hex', () => {
  assert.equal(hashBytes(new Uint8Array()), 'cbf29ce484222325');
  const hello = new TextEncoder().encode('hello');
  // FNV-1a 64-bit reference vector for "hello".
  assert.equal(hashBytes(hello), 'a430d84680aabd0b');
  assert.equal(hashBytes(new Uint8ClampedArray(hello)), hashBytes(hello));
  assert.equal(hashBytes(new Uint8Array([0, 1, 2, 255])), hashBytes(new Uint8Array([0, 1, 2, 255])));
  assert.notEqual(hashBytes(new Uint8Array([0, 1, 2, 255])), hashBytes(new Uint8Array([0, 1, 2, 254])));
  assert.match(hashBytes(new Uint8Array([1, 2, 3, 4])), /^[0-9a-f]{16}$/);
});

test('whitebox bundle factory returns the frozen humanoid-64 QA bundle', () => {
  const bundle = createHumanoid64WhiteboxBundle();
  assert.equal(bundle.schemaVersion, 'pxs-gen/2.0');
  assert.equal(bundle.id, 'humanoid-64');
  assert.equal(bundle.base, 'humanoid-64');
  assert.equal(bundle.actionLib, '2.0.0');
  assert.deepEqual(bundle.parts, {});
  assert.deepEqual(bundle.equipment, {});
  assert.equal(bundle.vfxParts, undefined);
  assert.equal(bundle.palette.outline, 'classic_ink');
  assert.equal(bundle.palette.ink, '#1c1a22');
  assert.deepEqual(bundle.palette.ramps, {});
  assert.deepEqual(bundle.palette.slotRamps, {});
  assertDeepFrozen(bundle, 'whitebox');
  const result = validateV2Bundle(bundle);
  assert.equal(result.ok, true, JSON.stringify(result.issues));
});

test('whitebox factory returns independent clones', () => {
  const left = createHumanoid64WhiteboxBundle();
  const right = createHumanoid64WhiteboxBundle();
  assert.notEqual(left, right);
  assert.deepEqual(left, right);
});
