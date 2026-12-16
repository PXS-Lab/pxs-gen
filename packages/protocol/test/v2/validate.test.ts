import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ACTION_LIB_VERSION,
  BASE_ID,
  validateV2Bundle,
  type V2ValidationResult,
} from '../../src/index.ts';

function validBundle(): Record<string, unknown> {
  return {
    schemaVersion: 'pxs-gen/2.0',
    id: 'hero',
    base: BASE_ID,
    actionLib: ACTION_LIB_VERSION,
    palette: {
      ramps: { steel: ['#111111', '#222222'] },
      slotRamps: { chest: 'steel' },
      outline: 'sel_out_unified',
      ink: '#111122',
    },
    parts: {
      chest: {
        id: 'chest-plate',
        slot: 'chest',
        raster: {
          default: { grid: ['.1.', '111'], anchor: [1, 1] },
        },
      },
    },
    equipment: { chest: 'chest-plate' },
  };
}

function expectValid(bundle: unknown): V2ValidationResult {
  const result = validateV2Bundle(bundle);
  assert.equal(result.ok, true, JSON.stringify(result.issues));
  assert.deepEqual(result.issues, []);
  return result;
}

function expectIssue(
  bundle: unknown,
  code: string,
  path: string,
): V2ValidationResult {
  const result = validateV2Bundle(bundle);
  assert.equal(result.ok, false);
  assert.ok(
    result.issues.some((issue) => issue.code === code && issue.path === path),
    `expected ${code} at ${path}, got ${JSON.stringify(result.issues)}`,
  );
  return result;
}

test('minimal valid 2.0 bundle passes shape validation', () => {
  expectValid(validBundle());
  const withExtension = validBundle();
  withExtension.actionExtensions = [{
    schemaVersion: 'pxs-action-ext/2.0',
    id: 'custom_jab',
    name: 'Custom Jab',
    loop: false,
    frames: [{ pose: 'strike', durationMs: 90 }],
  }];
  expectValid(withExtension);
});

test('bundle schema, base and action library gates use stable codes and pointers', () => {
  const missingSchema = validBundle();
  delete missingSchema.schemaVersion;
  expectIssue(missingSchema, 'V2_SCHEMA_REQUIRED', '/schemaVersion');

  expectIssue({ ...validBundle(), schemaVersion: 'pxs-gen/1.0' }, 'V2_SCHEMA_UNSUPPORTED', '/schemaVersion');
  expectIssue({ ...validBundle(), schemaVersion: 2 }, 'V2_SCHEMA_UNSUPPORTED', '/schemaVersion');
  expectIssue({ ...validBundle(), base: 'humanoid-48' }, 'V2_BASE_UNKNOWN', '/base');
  expectIssue({ ...validBundle(), actionLib: '2.0.0' }, 'V2_ACTIONLIB_UNSUPPORTED', '/actionLib');
  expectIssue({ ...validBundle(), id: 'Hero' }, 'V2_ID_INVALID', '/id');
  expectIssue({ ...validBundle(), id: 'a'.repeat(65) }, 'V2_ID_INVALID', '/id');

  const missingBase = validBundle();
  delete missingBase.base;
  expectIssue(missingBase, 'V2_FIELD_MISSING', '/base');
});

test('root and nested forbidden override fields are rejected at JSON Pointers', () => {
  for (const field of ['rig', 'sockets', 'anchors', 'layers', 'actions', 'clips', 'actionMap', 'paletteId', 'a/b~c']) {
    const bundle = validBundle();
    bundle[field] = {};
    expectIssue(bundle, 'V2_FIELD_FORBIDDEN', `/${field.replace(/~/g, '~0').replace(/\//g, '~1')}`);
  }

  const paletteField = validBundle();
  (paletteField.palette as Record<string, unknown>).slots = {};
  expectIssue(paletteField, 'V2_FIELD_FORBIDDEN', '/palette/slots');

  const partField = validBundle();
  const chest = (partField.parts as Record<string, Record<string, unknown>>).chest;
  chest.uid = 'part-chest';
  expectIssue(partField, 'V2_FIELD_FORBIDDEN', '/parts/chest/uid');

  const rasterField = validBundle();
  const raster = ((rasterField.parts as Record<string, Record<string, Record<string, Record<string, unknown>>>>).chest.raster.default);
  raster.symbols = {};
  expectIssue(rasterField, 'V2_FIELD_FORBIDDEN', '/parts/chest/raster/default/symbols');
});

test('palette ramps, slot bindings, outline and ink are strictly validated', () => {
  const reserved = validBundle();
  (reserved.palette as Record<string, unknown>).ramps = { body_primary: ['#000000'] };
  expectIssue(reserved, 'V2_PALETTE_INVALID', '/palette/ramps/body_primary');

  const unknownRamp = validBundle();
  (unknownRamp.palette as Record<string, unknown>).slotRamps = { chest: 'missing' };
  expectIssue(unknownRamp, 'V2_PALETTE_INVALID', '/palette/slotRamps/chest');

  const missingSlotRamp = validBundle();
  (missingSlotRamp.palette as Record<string, unknown>).slotRamps = {};
  expectIssue(missingSlotRamp, 'V2_PALETTE_INVALID', '/palette/slotRamps/chest');

  const unknownSlot = validBundle();
  (unknownSlot.palette as Record<string, unknown>).slotRamps = { chest: 'steel', hat: 'steel' };
  expectIssue(unknownSlot, 'V2_SLOT_UNKNOWN', '/palette/slotRamps/hat');

  const badRampName = validBundle();
  (badRampName.palette as Record<string, unknown>).ramps = { Bad: ['#ffffff'] };
  expectIssue(badRampName, 'V2_ID_INVALID', '/palette/ramps/Bad');

  const tooManyColors = validBundle();
  (tooManyColors.palette as Record<string, unknown>).ramps = {
    steel: ['#000000', '#111111', '#222222', '#333333', '#444444', '#555555', '#666666', '#777777', '#888888'],
  };
  expectIssue(tooManyColors, 'V2_LIMIT_EXCEEDED', '/palette/ramps/steel');

  const emptyRamp = validBundle();
  (emptyRamp.palette as Record<string, unknown>).ramps = { steel: [] };
  expectIssue(emptyRamp, 'V2_PALETTE_INVALID', '/palette/ramps/steel');

  const badColor = validBundle();
  (badColor.palette as Record<string, unknown>).ramps = { steel: ['#12345', 'red'] };
  expectIssue(badColor, 'V2_PALETTE_INVALID', '/palette/ramps/steel/0');
  expectIssue(badColor, 'V2_PALETTE_INVALID', '/palette/ramps/steel/1');

  const tooManyRamps = validBundle();
  const ramps: Record<string, string[]> = {};
  for (let index = 0; index < 17; index += 1) ramps[`r${index}`] = ['#000000'];
  (tooManyRamps.palette as Record<string, unknown>).ramps = ramps;
  (tooManyRamps.palette as Record<string, unknown>).slotRamps = { chest: 'r0' };
  expectIssue(tooManyRamps, 'V2_LIMIT_EXCEEDED', '/palette/ramps');

  expectIssue(
    { ...validBundle(), palette: { ...(validBundle().palette as object), outline: 'sticker_unified' } },
    'V2_PALETTE_INVALID',
    '/palette/outline',
  );
  expectIssue(
    { ...validBundle(), palette: { ...(validBundle().palette as object), ink: '#11223344' } },
    'V2_PALETTE_INVALID',
    '/palette/ink',
  );
});

test('part records, slots, equipment and duplicate ids resolve strictly', () => {
  const unknownSlot = validBundle();
  (unknownSlot.parts as Record<string, unknown>).hat = { id: 'hat', slot: 'hat', raster: { default: { grid: ['1'], anchor: [0, 0] } } };
  expectIssue(unknownSlot, 'V2_SLOT_UNKNOWN', '/parts/hat');

  const mismatch = validBundle();
  ((mismatch.parts as Record<string, Record<string, unknown>>).chest).slot = 'weapon';
  expectIssue(mismatch, 'V2_PART_SLOT_MISMATCH', '/parts/chest/slot');

  const keyMismatch = validBundle();
  ((keyMismatch.parts as Record<string, Record<string, unknown>>).chest).id = 'other-id';
  expectIssue(keyMismatch, 'V2_PART_UNRESOLVED', '/equipment/chest');

  const unresolvedEquipment = validBundle();
  unresolvedEquipment.equipment = { chest: 'missing-part' };
  expectIssue(unresolvedEquipment, 'V2_PART_UNRESOLVED', '/equipment/chest');

  const unknownEquipSlot = validBundle();
  (unknownEquipSlot.equipment as Record<string, unknown>).hat = 'chest-plate';
  expectIssue(unknownEquipSlot, 'V2_SLOT_UNKNOWN', '/equipment/hat');

  const duplicate = validBundle();
  (duplicate.palette as Record<string, unknown>).slotRamps = { chest: 'steel', cape: 'steel' };
  duplicate.parts = {
    ...(duplicate.parts as object),
    cape: {
      id: 'chest-plate',
      slot: 'cape',
      raster: { default: { grid: ['1'], anchor: [0, 0] } },
    },
  };
  expectIssue(duplicate, 'V2_PART_DUPLICATE', '/parts/cape/id');
});

test('part raster rectangularity, symbol palette range, anchors and limits are enforced', () => {
  const bundleWithGrid = (grid: string[], anchor: unknown, slot = 'chest', limitType = 'part'): Record<string, unknown> => {
    const bundle = validBundle();
    const slotRamp = slot === 'cape' ? 'steel' : 'steel';
    (bundle.palette as Record<string, unknown>).slotRamps = { [slot]: slotRamp };
    if (limitType === 'part') {
      bundle.parts = {
        [slot]: { id: `${slot}-part`, slot, raster: { default: { grid, anchor } } },
      };
      bundle.equipment = slot === 'chest' ? { chest: `${slot}-part` } : {};
    }
    return bundle;
  };

  expectIssue(bundleWithGrid(['11', '1'], [0, 0]), 'V2_RASTER_INVALID', '/parts/chest/raster/default/grid/1');
  expectIssue(bundleWithGrid(['0'], [0, 0]), 'V2_RASTER_INVALID', '/parts/chest/raster/default/grid/0');
  expectIssue(bundleWithGrid(['A'], [0, 0]), 'V2_RASTER_INVALID', '/parts/chest/raster/default/grid/0');
  expectIssue(bundleWithGrid(['3'], [0, 0]), 'V2_PALETTE_INVALID', '/parts/chest/raster/default/grid/0');
  expectIssue(bundleWithGrid([], [0, 0]), 'V2_RASTER_INVALID', '/parts/chest/raster/default/grid');
  expectIssue(bundleWithGrid(['1'], [0, 1]), 'V2_ANCHOR_INVALID', '/parts/chest/raster/default/anchor');
  expectIssue(bundleWithGrid(['1'], [-1, 0]), 'V2_ANCHOR_INVALID', '/parts/chest/raster/default/anchor');
  expectIssue(bundleWithGrid(['1'], [0.5, 0]), 'V2_ANCHOR_INVALID', '/parts/chest/raster/default/anchor');
  expectIssue(bundleWithGrid(['1'], 'bad'), 'V2_ANCHOR_INVALID', '/parts/chest/raster/default/anchor');

  const wide: string[] = [];
  for (let index = 0; index < 33; index += 1) wide.push('.');
  const wideChest = bundleWithGrid([wide.join('')], [0, 0]);
  expectIssue(wideChest, 'V2_LIMIT_EXCEEDED', '/parts/chest/raster/default/grid');
  const wideCape = bundleWithGrid([wide.join('')], [0, 0], 'cape');
  expectValid(wideCape);

  const missingDefault = validBundle();
  const chest = (missingDefault.parts as Record<string, Record<string, unknown>>).chest;
  (chest.raster as Record<string, unknown>) = { poses: {} };
  expectIssue(missingDefault, 'V2_FIELD_MISSING', '/parts/chest/raster/default');

  const unknownPose = validBundle();
  const unknownPoseRaster = (unknownPose.parts as Record<string, Record<string, Record<string, unknown>>>).chest.raster;
  unknownPoseRaster.poses = { hover: { grid: ['1'], anchor: [0, 0] } };
  expectIssue(unknownPose, 'V2_POSE_UNKNOWN', '/parts/chest/raster/poses/hover');

  const hidesOnChest = validBundle();
  ((hidesOnChest.parts as Record<string, Record<string, unknown>>).chest).hidesSlots = ['hair'];
  expectIssue(hidesOnChest, 'V2_HIDE_INVALID', '/parts/chest/hidesSlots');

  const helmetBundle = (hidesSlots: unknown): Record<string, unknown> => {
    const bundle = validBundle();
    (bundle.palette as Record<string, unknown>).slotRamps = { chest: 'steel', helmet: 'steel' };
    bundle.parts = {
      chest: (bundle.parts as Record<string, unknown>).chest,
      helmet: {
        id: 'helm',
        slot: 'helmet',
        hidesSlots,
        raster: { default: { grid: ['1'], anchor: [0, 0] } },
      },
    };
    bundle.equipment = { chest: 'chest-plate', helmet: 'helm' };
    return bundle;
  };
  expectValid(helmetBundle(['hair']));
  expectIssue(helmetBundle(['hair', 'hair']), 'V2_HIDE_INVALID', '/parts/helmet/hidesSlots/1');
  expectIssue(helmetBundle(['head']), 'V2_HIDE_INVALID', '/parts/helmet/hidesSlots/0');

  const attackOnChest = validBundle();
  ((attackOnChest.parts as Record<string, Record<string, unknown>>).chest).attackOnly = true;
  expectIssue(attackOnChest, 'V2_FIELD_FORBIDDEN', '/parts/chest/attackOnly');

  const weaponBundle = (attackOnly: unknown): Record<string, unknown> => {
    const bundle = validBundle();
    (bundle.palette as Record<string, unknown>).slotRamps = { chest: 'steel', weapon: 'steel' };
    bundle.parts = {
      chest: (bundle.parts as Record<string, unknown>).chest,
      weapon: {
        id: 'sword',
        slot: 'weapon',
        attackOnly,
        raster: { default: { grid: ['1'], anchor: [0, 0] } },
      },
    };
    bundle.equipment = { chest: 'chest-plate', weapon: 'sword' };
    return bundle;
  };
  expectValid(weaponBundle(true));
  expectIssue(weaponBundle('yes'), 'V2_FIELD_FORBIDDEN', '/parts/weapon/attackOnly');
});

test('VFX parts and maps must agree and resolve ramps', () => {
  const vfxBundle = (): Record<string, unknown> => {
    const bundle = validBundle();
    (bundle.palette as Record<string, unknown>).vfxRamps = { vfx_slash_arc: 'steel' };
    bundle.vfxParts = {
      spark: {
        id: 'spark',
        slot: 'vfx',
        vfxId: 'vfx_slash_arc',
        raster: { default: { grid: ['1'], anchor: [0, 0] } },
      },
    };
    bundle.vfx = { vfx_slash_arc: 'spark' };
    return bundle;
  };
  expectValid(vfxBundle());

  const unresolved = vfxBundle();
  unresolved.vfx = {};
  expectIssue(unresolved, 'V2_PART_UNRESOLVED', '/vfxParts/spark');

  const badPartRef = vfxBundle();
  badPartRef.vfx = { vfx_slash_arc: 'missing' };
  expectIssue(badPartRef, 'V2_PART_UNRESOLVED', '/vfx/vfx_slash_arc');

  const unknownVfxKey = vfxBundle();
  unknownVfxKey.vfx = { ...(unknownVfxKey.vfx as object), vfx_missing: 'spark' };
  expectIssue(unknownVfxKey, 'V2_VFX_UNKNOWN', '/vfx/vfx_missing');

  const missingVfxRamp = vfxBundle();
  (missingVfxRamp.palette as Record<string, unknown>).vfxRamps = {};
  expectIssue(missingVfxRamp, 'V2_PALETTE_INVALID', '/palette/vfxRamps/vfx_slash_arc');

  const unknownVfxId = vfxBundle();
  const vfxParts = unknownVfxId.vfxParts as Record<string, Record<string, unknown>>;
  vfxParts.spark.vfxId = 'vfx_missing';
  expectIssue(unknownVfxId, 'V2_VFX_UNKNOWN', '/vfxParts/spark/vfxId');

  const vfxKeyMismatch = vfxBundle();
  const renamedParts = vfxKeyMismatch.vfxParts as Record<string, Record<string, unknown>>;
  renamedParts.spark_renamed = renamedParts.spark;
  delete renamedParts.spark;
  vfxKeyMismatch.vfx = { vfx_slash_arc: 'spark_renamed' };
  expectIssue(vfxKeyMismatch, 'V2_PART_UNRESOLVED', '/vfxParts/spark_renamed/id');

  const wrongSlot = vfxBundle();
  const wrongParts = wrongSlot.vfxParts as Record<string, Record<string, unknown>>;
  wrongParts.spark.slot = 'chest';
  expectIssue(wrongSlot, 'V2_PART_SLOT_MISMATCH', '/vfxParts/spark/slot');

  const duplicateVfx = vfxBundle();
  (duplicateVfx.vfxParts as Record<string, Record<string, unknown>>).spark2 = {
    id: 'spark2',
    slot: 'vfx',
    vfxId: 'vfx_slash_arc',
    raster: { default: { grid: ['1'], anchor: [0, 0] } },
  };
  expectIssue(duplicateVfx, 'V2_PART_DUPLICATE', '/vfxParts/spark2/vfxId');

  const tooManyVfx = vfxBundle();
  const many: Record<string, unknown> = {};
  for (let index = 0; index < 15; index += 1) {
    many[`v${index}`] = {
      id: `v${index}`,
      slot: 'vfx',
      vfxId: 'vfx_slash_arc',
      raster: { default: { grid: ['1'], anchor: [0, 0] } },
    };
  }
  tooManyVfx.vfxParts = many;
  expectIssue(tooManyVfx, 'V2_LIMIT_EXCEEDED', '/vfxParts');
});

test('embedded action extensions report prefixed paths, duplicates and limits', () => {
  const embeddedBad: Record<string, unknown> = validBundle();
  embeddedBad.actionExtensions = [{
    schemaVersion: 'pxs-action-ext/2.0',
    id: 'custom_bad',
    name: 'Custom Bad',
    loop: false,
    frames: [{ pose: 'hover', durationMs: 100 }],
  }];
  expectIssue(embeddedBad, 'V2_POSE_UNKNOWN', '/actionExtensions/0/frames/0/pose');

  const duplicate: Record<string, unknown> = validBundle();
  duplicate.actionExtensions = [
    {
      schemaVersion: 'pxs-action-ext/2.0',
      id: 'custom_same',
      name: 'Same One',
      loop: false,
      frames: [{ pose: 'default', durationMs: 100 }],
    },
    {
      schemaVersion: 'pxs-action-ext/2.0',
      id: 'custom_same',
      name: 'Same Two',
      loop: false,
      frames: [{ pose: 'default', durationMs: 100 }],
    },
  ];
  expectIssue(duplicate, 'V2_ACTION_DUPLICATE', '/actionExtensions/1/id');

  const presetCollision: Record<string, unknown> = validBundle();
  presetCollision.actionExtensions = [{
    schemaVersion: 'pxs-action-ext/2.0',
    id: 'attack_dual',
    name: 'Collision',
    loop: false,
    frames: [{ pose: 'default', durationMs: 100 }],
  }];
  expectIssue(presetCollision, 'V2_ACTION_DUPLICATE', '/actionExtensions/0/id');

  const tooMany: Record<string, unknown> = validBundle();
  tooMany.actionExtensions = Array.from({ length: 9 }, (_, index) => ({
    schemaVersion: 'pxs-action-ext/2.0',
    id: `ext_${index}`,
    name: `Ext ${index}`,
    loop: false,
    frames: [{ pose: 'default', durationMs: 100 }],
  }));
  expectIssue(tooMany, 'V2_LIMIT_EXCEEDED', '/actionExtensions');
});

test('bundle validation is total for malformed roots, cycles and non-finite numbers', () => {
  const cyclic: Record<string, unknown> = validBundle();
  cyclic.parts = cyclic;
  const cyclicExt: Record<string, unknown> = validBundle();
  const extension: Record<string, unknown> = {
    schemaVersion: 'pxs-action-ext/2.0',
    id: 'cycle_ext',
    name: 'Cycle',
    loop: false,
    frames: [],
  };
  extension.layers = extension as unknown as string[];
  cyclicExt.actionExtensions = [extension];

  for (const input of [null, undefined, 42, 'bundle', [], true, cyclic, cyclicExt]) {
    assert.doesNotThrow(() => validateV2Bundle(input));
    const result = validateV2Bundle(input);
    assert.equal(result.ok, false);
  }

  const nonFinite = validBundle();
  ((nonFinite.parts as Record<string, Record<string, Record<string, Record<string, unknown>>>>).chest
    .raster.default.anchor) = [Number.NaN, Number.POSITIVE_INFINITY];
  expectIssue(nonFinite, 'V2_ANCHOR_INVALID', '/parts/chest/raster/default/anchor');

  const nonFiniteExtension = validBundle();
  nonFiniteExtension.actionExtensions = [{
    schemaVersion: 'pxs-action-ext/2.0',
    id: 'bad_duration',
    name: 'Bad Duration',
    loop: false,
    frames: [{ pose: 'default', durationMs: Number.NaN }],
  }];
  expectIssue(nonFiniteExtension, 'V2_FRAME_INVALID', '/actionExtensions/0/frames/0/durationMs');
});

test('implicit frozen body rasters validate capacity against rebound slot ramps', () => {
  const bundleWithHeadRamp = (rampName: string, colors: string[]): Record<string, unknown> => {
    const bundle = validBundle();
    bundle.parts = {};
    bundle.equipment = {};
    bundle.palette = {
      ramps: { [rampName]: colors },
      slotRamps: { head: rampName },
      outline: 'classic_ink',
      ink: '#000000',
    };
    return bundle;
  };

  expectIssue(
    bundleWithHeadRamp('mono', ['#112233']),
    'V2_PALETTE_INVALID',
    '/palette/slotRamps/head',
  );
  expectValid(bundleWithHeadRamp('duo', ['#112233', '#445566']));

  const torsoMono = validBundle();
  torsoMono.parts = {};
  torsoMono.equipment = {};
  torsoMono.palette = {
    ramps: { mono: ['#112233'] },
    slotRamps: { torso: 'mono' },
    outline: 'classic_ink',
    ink: '#000000',
  };
  expectValid(torsoMono);

  const explicitHead = validBundle();
  explicitHead.palette = {
    ramps: { mono: ['#112233'] },
    slotRamps: { head: 'mono' },
    outline: 'classic_ink',
    ink: '#000000',
  };
  explicitHead.parts = {
    head: {
      id: 'head',
      slot: 'head',
      raster: { default: { grid: ['1'], anchor: [0, 0] } },
    },
  };
  explicitHead.equipment = {};
  expectValid(explicitHead);
});

test('validation reporting is sorted by severity, path, code and message', () => {
  const bundle = validBundle();
  bundle.rig = {};
  bundle.actionLib = '9.9.9';
  bundle.id = 'BAD';
  const result = validateV2Bundle(bundle);
  assert.equal(result.ok, false);
  assert.ok(result.issues.length >= 3);
  const sorted = [...result.issues].sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'error' ? -1 : 1;
    if (a.path !== b.path) return a.path < b.path ? -1 : 1;
    if (a.code !== b.code) return a.code < b.code ? -1 : 1;
    return a.message < b.message ? -1 : a.message > b.message ? 1 : 0;
  });
  assert.deepEqual(result.issues, sorted);
  assert.ok(result.issues.every((issue) => issue.severity === 'error'));
});
