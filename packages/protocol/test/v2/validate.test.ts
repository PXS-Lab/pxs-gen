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
      ramps: { steel: ['#111111', '#222222', '#333333'] },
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
    frames: [{ durationMs: 90, layers: { arms: { variant: 'strike' } } }],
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
  expectIssue({ ...validBundle(), actionLib: '1.0.0' }, 'V2_ACTIONLIB_UNSUPPORTED', '/actionLib');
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

test('palette ramps enforce 3/6 tuples, hex colors and strictly increasing luma', () => {
  const validSix = validBundle();
  (validSix.palette as Record<string, unknown>).ramps = {
    steel: ['#000000', '#111111', '#222222', '#333333', '#444444', '#555555'],
  };
  expectValid(validSix);

  for (const ramp of [
    ['#111111', '#222222'],
    ['#111111', '#222222', '#333333', '#444444'],
    ['#111111', '#222222', '#333333', '#444444', '#555555'],
    ['#111111', '#222222', '#333333', '#444444', '#555555', '#666666', '#777777'],
    [],
  ]) {
    const bundle = validBundle();
    (bundle.palette as Record<string, unknown>).ramps = { steel: ramp };
    expectIssue(bundle, 'V2_PALETTE_INVALID', '/palette/ramps/steel');
  }

  const reserved = validBundle();
  (reserved.palette as Record<string, unknown>).ramps = { body_primary: ['#111111', '#222222', '#333333'] };
  expectIssue(reserved, 'V2_PALETTE_INVALID', '/palette/ramps/body_primary');

  const reservedVfx = validBundle();
  (reservedVfx.palette as Record<string, unknown>).ramps = { vfx: ['#111111', '#222222', '#333333'] };
  expectIssue(reservedVfx, 'V2_PALETTE_INVALID', '/palette/ramps/vfx');

  const badColor = validBundle();
  (badColor.palette as Record<string, unknown>).ramps = { steel: ['#12345', '#222222', 'red'] };
  expectIssue(badColor, 'V2_PALETTE_INVALID', '/palette/ramps/steel');

  const flatLuma = validBundle();
  (flatLuma.palette as Record<string, unknown>).ramps = { steel: ['#111111', '#111111', '#333333'] };
  expectIssue(flatLuma, 'V2_PALETTE_INVALID', '/palette/ramps/steel');

  const decreasingLuma = validBundle();
  (decreasingLuma.palette as Record<string, unknown>).ramps = { steel: ['#333333', '#222222', '#111111'] };
  expectIssue(decreasingLuma, 'V2_PALETTE_INVALID', '/palette/ramps/steel');

  const badSixLuma = validBundle();
  (badSixLuma.palette as Record<string, unknown>).ramps = {
    steel: ['#000000', '#111111', '#333333', '#333333', '#444444', '#555555'],
  };
  expectIssue(badSixLuma, 'V2_PALETTE_INVALID', '/palette/ramps/steel');

  const badRampName = validBundle();
  (badRampName.palette as Record<string, unknown>).ramps = { Bad: ['#111111', '#222222', '#333333'] };
  expectIssue(badRampName, 'V2_ID_INVALID', '/palette/ramps/Bad');

  const tooManyRamps = validBundle();
  const ramps: Record<string, string[]> = {};
  for (let index = 0; index < 17; index += 1) ramps[`r${index}`] = ['#111111', '#222222', '#333333'];
  (tooManyRamps.palette as Record<string, unknown>).ramps = ramps;
  (tooManyRamps.palette as Record<string, unknown>).slotRamps = { chest: 'r0' };
  expectIssue(tooManyRamps, 'V2_LIMIT_EXCEEDED', '/palette/ramps');
});

test('palette materials and slot bindings are strictly validated', () => {
  const primary = validBundle();
  (primary.palette as Record<string, unknown>).materials = { primary: 'steel' };
  expectIssue(primary, 'V2_FIELD_FORBIDDEN', '/palette/materials/primary');

  const unknownMaterial = validBundle();
  (unknownMaterial.palette as Record<string, unknown>).materials = { scales: 'steel' };
  expectIssue(unknownMaterial, 'V2_PALETTE_INVALID', '/palette/materials/scales');

  const unknownMaterialRamp = validBundle();
  (unknownMaterialRamp.palette as Record<string, unknown>).materials = { skin: 'missing' };
  expectIssue(unknownMaterialRamp, 'V2_PALETTE_INVALID', '/palette/materials/skin');

  const tooManyMaterials = validBundle();
  (tooManyMaterials.palette as Record<string, unknown>).materials = {
    skin: 'steel', hair: 'steel', metal: 'steel', wood: 'steel', cloth: 'steel',
    under: 'steel', trim: 'steel', accent: 'steel', gem: 'steel', glow: 'steel',
    vfx: 'steel', beta: 'steel', extra: 'steel',
  };
  expectIssue(tooManyMaterials, 'V2_LIMIT_EXCEEDED', '/palette/materials');

  const validMaterials = validBundle();
  (validMaterials.palette as Record<string, unknown>).materials = { skin: 'steel' };
  expectValid(validMaterials);

  const unknownRamp = validBundle();
  (unknownRamp.palette as Record<string, unknown>).slotRamps = { chest: 'missing' };
  expectIssue(unknownRamp, 'V2_PALETTE_INVALID', '/palette/slotRamps/chest');

  const missingSlotRamp = validBundle();
  (missingSlotRamp.palette as Record<string, unknown>).slotRamps = {};
  expectIssue(missingSlotRamp, 'V2_PALETTE_INVALID', '/palette/slotRamps/chest');

  const unknownSlot = validBundle();
  (unknownSlot.palette as Record<string, unknown>).slotRamps = { chest: 'steel', hat: 'steel' };
  expectIssue(unknownSlot, 'V2_SLOT_UNKNOWN', '/palette/slotRamps/hat');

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

test('semantic symbol alphabet, letter materials and per-part symbol rebinding', () => {
  const withGrid = (grid: string[], extra?: (bundle: Record<string, unknown>) => void): Record<string, unknown> => {
    const bundle = validBundle();
    const raster = (bundle.parts as Record<string, Record<string, Record<string, Record<string, unknown>>>>).chest.raster.default;
    raster.grid = grid;
    raster.anchor = [0, 0];
    extra?.(bundle);
    return bundle;
  };

  expectValid(withGrid(['123456']));
  expectValid(withGrid(['#1 .']));
  expectIssue(withGrid(['8']), 'V2_RASTER_INVALID', '/parts/chest/raster/default/grid/0');
  expectIssue(withGrid(['Z']), 'V2_RASTER_INVALID', '/parts/chest/raster/default/grid/0');
  expectIssue(withGrid(['s']), 'V2_PALETTE_INVALID', '/palette/materials/skin');

  const withSkinMaterial = (grid: string[], extra?: (bundle: Record<string, unknown>) => void): Record<string, unknown> => {
    const bundle = withGrid(grid, extra);
    (bundle.palette as Record<string, unknown>).materials = { skin: 'steel' };
    return bundle;
  };
  expectValid(withSkinMaterial(['sS1']));
  expectValid(withSkinMaterial(['s.'], (bundle) => {
    const chest = (bundle.parts as Record<string, Record<string, unknown>>).chest;
    chest.symbols = { '2': 'skin' };
  }));
  expectValid(withGrid(['1'], (bundle) => {
    const chest = (bundle.parts as Record<string, Record<string, unknown>>).chest;
    chest.symbols = { '2': 'primary' };
  }));

  const badSymbolKey = withGrid(['1'], (bundle) => {
    const chest = (bundle.parts as Record<string, Record<string, unknown>>).chest;
    chest.symbols = { '7': 'primary' };
  });
  expectIssue(badSymbolKey, 'V2_RASTER_INVALID', '/parts/chest/raster/symbols/7');

  const badSymbolValue = withGrid(['1'], (bundle) => {
    const chest = (bundle.parts as Record<string, Record<string, unknown>>).chest;
    chest.symbols = { '2': 'metal' };
  });
  expectIssue(badSymbolValue, 'V2_RASTER_INVALID', '/parts/chest/raster/symbols/2');

  const badSymbolValueType = withGrid(['1'], (bundle) => {
    const chest = (bundle.parts as Record<string, Record<string, unknown>>).chest;
    chest.symbols = { '2': 4 };
  });
  expectIssue(badSymbolValueType, 'V2_RASTER_INVALID', '/parts/chest/raster/symbols/2');
});

test('part flags hidesHair, noOutline and attackOnly are validated per slot', () => {
  const helmetBundle = (hidesHair: unknown): Record<string, unknown> => {
    const bundle = validBundle();
    (bundle.palette as Record<string, unknown>).slotRamps = { chest: 'steel', helmet: 'steel' };
    bundle.parts = {
      chest: (bundle.parts as Record<string, unknown>).chest,
      helmet: {
        id: 'helm',
        slot: 'helmet',
        hidesHair,
        raster: { default: { grid: ['1'], anchor: [0, 0] } },
      },
    };
    bundle.equipment = { chest: 'chest-plate', helmet: 'helm' };
    return bundle;
  };
  expectValid(helmetBundle(true));
  expectValid(helmetBundle(false));
  expectIssue(helmetBundle('yes'), 'V2_HIDE_INVALID', '/parts/helmet/hidesHair');

  const hidesOnChest = validBundle();
  ((hidesOnChest.parts as Record<string, Record<string, unknown>>).chest).hidesHair = true;
  expectIssue(hidesOnChest, 'V2_HIDE_INVALID', '/parts/chest/hidesHair');

  const legacyHides = validBundle();
  ((legacyHides.parts as Record<string, Record<string, unknown>>).chest).hidesSlots = ['hair'];
  expectIssue(legacyHides, 'V2_FIELD_FORBIDDEN', '/parts/chest/hidesSlots');

  const badOutline = validBundle();
  ((badOutline.parts as Record<string, Record<string, unknown>>).chest).noOutline = 'yes';
  expectIssue(badOutline, 'V2_RASTER_INVALID', '/parts/chest/noOutline');
  const goodOutline = validBundle();
  ((goodOutline.parts as Record<string, Record<string, unknown>>).chest).noOutline = true;
  expectValid(goodOutline);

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

test('part raster rectangularity, anchors and slot limits are enforced', () => {
  const bundleWithGrid = (grid: string[], anchor: unknown, slot = 'chest', limitType = 'part'): Record<string, unknown> => {
    const bundle = validBundle();
    (bundle.palette as Record<string, unknown>).slotRamps = { [slot]: 'steel' };
    if (limitType === 'part') {
      bundle.parts = {
        [slot]: { id: `${slot}-part`, slot, raster: { default: { grid, anchor } } },
      };
      bundle.equipment = slot === 'chest' ? { chest: `${slot}-part` } : {};
    }
    return bundle;
  };

  expectIssue(bundleWithGrid(['11', '1'], [0, 0]), 'V2_RASTER_INVALID', '/parts/chest/raster/default/grid/1');
  expectIssue(bundleWithGrid([''], [0, 0]), 'V2_RASTER_INVALID', '/parts/chest/raster/default/grid/0');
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
});

test('VFX parts require noOutline true, allow fallback ramps and validate mapping', () => {
  const vfxBundle = (overrides: (part: Record<string, unknown>, bundle: Record<string, unknown>) => void = () => {}): Record<string, unknown> => {
    const bundle = validBundle();
    (bundle.palette as Record<string, unknown>).materials = { vfx: 'steel' };
    bundle.vfxParts = {
      spark: {
        id: 'spark',
        slot: 'vfx',
        vfxId: 'vfx_slash_arc',
        noOutline: true,
        raster: { default: { grid: ['vV#1'], anchor: [0, 0] } },
      },
    };
    bundle.vfx = { vfx_slash_arc: 'spark' };
    overrides(((bundle.vfxParts as Record<string, Record<string, unknown>>).spark), bundle);
    return bundle;
  };
  expectValid(vfxBundle());

  const letterWithoutMaterial = vfxBundle((part, bundle) => {
    part.raster = { default: { grid: ['vV1'], anchor: [0, 0] } };
    delete (bundle.palette as Record<string, unknown>).materials;
  });
  expectIssue(letterWithoutMaterial, 'V2_PALETTE_INVALID', '/palette/materials/vfx');
  const digitsWithoutMaterial = vfxBundle((part, bundle) => {
    part.raster = { default: { grid: ['1#'], anchor: [0, 0] } };
    delete (bundle.palette as Record<string, unknown>).materials;
  });
  expectValid(digitsWithoutMaterial);

  const missingNoOutline = vfxBundle((part) => { delete part.noOutline; });
  expectIssue(missingNoOutline, 'V2_RASTER_INVALID', '/vfxParts/spark/noOutline');
  const falseNoOutline = vfxBundle((part) => { part.noOutline = false; });
  expectIssue(falseNoOutline, 'V2_RASTER_INVALID', '/vfxParts/spark/noOutline');

  const customVfxRamp = vfxBundle((_part, bundle) => {
    (bundle.palette as Record<string, unknown>).vfxRamps = { vfx_slash_arc: 'steel' };
  });
  expectValid(customVfxRamp);
  const badVfxRamp = vfxBundle((_part, bundle) => {
    (bundle.palette as Record<string, unknown>).vfxRamps = { vfx_slash_arc: 'missing' };
  });
  expectIssue(badVfxRamp, 'V2_PALETTE_INVALID', '/palette/vfxRamps/vfx_slash_arc');

  const unresolved = vfxBundle((_part, bundle) => { bundle.vfx = {}; });
  expectIssue(unresolved, 'V2_PART_UNRESOLVED', '/vfxParts/spark');

  const badPartRef = vfxBundle((_part, bundle) => { bundle.vfx = { vfx_slash_arc: 'missing' }; });
  expectIssue(badPartRef, 'V2_PART_UNRESOLVED', '/vfx/vfx_slash_arc');

  const unknownVfxKey = vfxBundle((_part, bundle) => {
    bundle.vfx = { ...(bundle.vfx as object), vfx_missing: 'spark' };
  });
  expectIssue(unknownVfxKey, 'V2_VFX_UNKNOWN', '/vfx/vfx_missing');

  const unknownVfxId = vfxBundle((part) => { part.vfxId = 'vfx_missing'; });
  expectIssue(unknownVfxId, 'V2_VFX_UNKNOWN', '/vfxParts/spark/vfxId');

  const vfxKeyMismatch = vfxBundle((_part, bundle) => {
    const parts = bundle.vfxParts as Record<string, Record<string, unknown>>;
    parts.spark_renamed = parts.spark;
    delete parts.spark;
    bundle.vfx = { vfx_slash_arc: 'spark_renamed' };
  });
  expectIssue(vfxKeyMismatch, 'V2_PART_UNRESOLVED', '/vfxParts/spark_renamed/id');

  const wrongSlot = vfxBundle((part) => { part.slot = 'chest'; });
  expectIssue(wrongSlot, 'V2_PART_SLOT_MISMATCH', '/vfxParts/spark/slot');

  const duplicateVfx = vfxBundle((_part, bundle) => {
    (bundle.vfxParts as Record<string, Record<string, unknown>>).spark2 = {
      id: 'spark2',
      slot: 'vfx',
      vfxId: 'vfx_slash_arc',
      noOutline: true,
      raster: { default: { grid: ['1'], anchor: [0, 0] } },
    };
  });
  expectIssue(duplicateVfx, 'V2_PART_DUPLICATE', '/vfxParts/spark2/vfxId');

  const tooManyVfx = vfxBundle((_part, bundle) => {
    const many: Record<string, unknown> = {};
    for (let index = 0; index < 15; index += 1) {
      many[`v${index}`] = {
        id: `v${index}`,
        slot: 'vfx',
        vfxId: 'vfx_slash_arc',
        noOutline: true,
        raster: { default: { grid: ['1'], anchor: [0, 0] } },
      };
    }
    bundle.vfxParts = many;
  });
  expectIssue(tooManyVfx, 'V2_LIMIT_EXCEEDED', '/vfxParts');
});

test('embedded action extensions report prefixed paths, duplicates and limits', () => {
  const embeddedBad: Record<string, unknown> = validBundle();
  embeddedBad.actionExtensions = [{
    schemaVersion: 'pxs-action-ext/2.0',
    id: 'custom_bad',
    name: 'Custom Bad',
    loop: false,
    frames: [{ durationMs: 100, layers: { legs: { variant: 'hover' } } }],
  }];
  expectIssue(embeddedBad, 'V2_POSE_UNKNOWN', '/actionExtensions/0/frames/0/layers/legs/variant');

  const outOfScope: Record<string, unknown> = validBundle();
  outOfScope.actionExtensions = [{
    schemaVersion: 'pxs-action-ext/2.0',
    id: 'custom_scope',
    name: 'Custom Scope',
    loop: false,
    layers: ['legs'],
    frames: [{ durationMs: 100, layers: { head: { hidden: true } } }],
  }];
  expectIssue(outOfScope, 'V2_LAYER_UNKNOWN', '/actionExtensions/0/frames/0/layers/head');

  const duplicate: Record<string, unknown> = validBundle();
  duplicate.actionExtensions = [
    {
      schemaVersion: 'pxs-action-ext/2.0',
      id: 'custom_same',
      name: 'Same One',
      loop: false,
      frames: [{ durationMs: 100, layers: {} }],
    },
    {
      schemaVersion: 'pxs-action-ext/2.0',
      id: 'custom_same',
      name: 'Same Two',
      loop: false,
      frames: [{ durationMs: 100, layers: {} }],
    },
  ];
  expectIssue(duplicate, 'V2_ACTION_DUPLICATE', '/actionExtensions/1/id');

  const invalidVariant: Record<string, unknown> = validBundle();
  invalidVariant.actionExtensions = [{
    schemaVersion: 'pxs-action-ext/2.0',
    id: 'custom_head_variant',
    name: 'Custom Head Variant',
    loop: false,
    frames: [{ durationMs: 100, layers: { head: { variant: 'thrust' } } }],
  }];
  expectIssue(invalidVariant, 'V2_ACTION_INVALID', '/actionExtensions/0/frames/0/layers/head/variant');

  const presetCollision: Record<string, unknown> = validBundle();
  presetCollision.actionExtensions = [{
    schemaVersion: 'pxs-action-ext/2.0',
    id: 'attack_dual',
    name: 'Collision',
    loop: false,
    frames: [{ durationMs: 100, layers: {} }],
  }];
  expectIssue(presetCollision, 'V2_ACTION_DUPLICATE', '/actionExtensions/0/id');

  const tooMany: Record<string, unknown> = validBundle();
  tooMany.actionExtensions = Array.from({ length: 9 }, (_, index) => ({
    schemaVersion: 'pxs-action-ext/2.0',
    id: `ext_${index}`,
    name: `Ext ${index}`,
    loop: false,
    frames: [{ durationMs: 100, layers: {} }],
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
    frames: [{ durationMs: Number.NaN, layers: {} }],
  }];
  expectIssue(nonFiniteExtension, 'V2_FRAME_INVALID', '/actionExtensions/0/frames/0/durationMs');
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
