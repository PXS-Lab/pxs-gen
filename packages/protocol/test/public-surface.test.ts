import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

import * as entry from '../src/index.ts';

const ENTRY = fileURLToPath(new URL('../src/index.ts', import.meta.url));
const SRC_DIR = fileURLToPath(new URL('../src/', import.meta.url));

const V2_EXPORTS = [
  'ACTION_LIBRARY', 'ACTION_LIB_ID', 'ACTION_LIB_VERSION',
  'ActionExtension', 'ActionExtensionSchemaVersion', 'ActionExtensionValidationContext',
  'ActionFrame', 'BASE_ID', 'BODY_GUIDE_ORIGIN', 'BODY_GUIDE_SIZE', 'BODY_SLOTS',
  'BodySlot', 'CANVAS_SIZE', 'COMPOSITOR_PASSES', 'CharacterSlot', 'ColorRamp',
  'EQUIPMENT_SLOTS', 'EquipmentSlot', 'GENERIC_VFX_IDS', 'GENERIC_VFX_LIBRARY',
  'GROUND_Y', 'GenericVfxId', 'HUMANOID_64_BASE', 'Humanoid64Base', 'JointId',
  'LAYER_GROUPS', 'LayerGroup', 'LayerTransform', 'OutlineStyle', 'POSE_VARIANTS',
  'PRESET_ACTION_IDS', 'PaletteMaterial', 'PartRaster', 'Point2', 'PoseCoverageEntry',
  'PoseFallback', 'PoseRaster', 'PoseVariant', 'PresetAction', 'PresetActionId',
  'REQUIRED_LAYER_POSES', 'RampTier', 'ResolvedAction', 'ResolvedBundle', 'ResolvedFrame',
  'ResolvedLayerState', 'SLOT_ANCHORS', 'STANDING_HEIGHT', 'V2Bundle', 'V2Issue',
  'V2IssueCode', 'V2Palette', 'V2Part', 'V2SchemaVersion', 'V2ValidationError',
  'V2ValidationResult', 'createHumanoid64WhiteboxBundle', 'resolvePose', 'resolveV2Bundle',
  'validateActionExtension', 'validateV2Bundle',
];

const RETAINED_HELPER_EXPORTS = [
  'RGBA', 'V2_ACTION_EXTENSION_SCHEMA_VERSION', 'V2_SCHEMA_VERSION',
  'canonicalHash', 'canonicalStringify', 'hashBytes',
];

const LEGACY_EXPORTS = [
  'CANONICAL_COORDINATE_CONTRACT', 'CharacterBundle', 'Issue', 'RENDER_STYLES',
  'SCHEMA_STATUS', 'SCHEMA_VERSION', 'ValidationMode', 'ValidationResult',
  'registerExtensionValidator', 'resolveActionId', 'resolveActionTimeline',
  'resolveClipId', 'sampleActionElapsed', 'sampleClipState',
  'validateBundle', 'validateCapabilities',
];

const LEGACY_MODULES = [
  'types.ts', 'validate.ts', 'extensions.ts', 'capabilities.ts', 'routing.ts', 'timeline.ts',
];

function moduleExportNames(entryPath: string): string[] {
  const program = ts.createProgram([entryPath], {
    target: ts.ScriptTarget.ES2023,
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    allowImportingTsExtensions: true,
  });
  const checker = program.getTypeChecker();
  const sourceFile = program.getSourceFile(entryPath);
  const symbol = sourceFile && checker.getSymbolAtLocation(sourceFile);
  assert.ok(symbol, `program resolved ${entryPath}`);
  return checker.getExportsOfModule(symbol).map((exported) => exported.getName()).sort();
}

test('protocol entry exposes only v2 contracts plus retained canonical helpers', () => {
  const expected = [...V2_EXPORTS, ...RETAINED_HELPER_EXPORTS].sort();
  assert.deepEqual(moduleExportNames(ENTRY), expected);
});

test('protocol entry has no legacy 1.0 exports or modules', () => {
  const names = new Set(moduleExportNames(ENTRY));
  for (const legacy of LEGACY_EXPORTS) {
    assert.ok(!names.has(legacy), `legacy export ${legacy} is absent from the protocol entry`);
  }
  for (const moduleName of LEGACY_MODULES) {
    assert.ok(!existsSync(`${SRC_DIR}${moduleName}`), `legacy protocol module ${moduleName} is deleted`);
  }
});

test('protocol entry exposes v2 runtime values and retained helpers', () => {
  const runtime = entry as Record<string, unknown>;
  for (const name of [
    'ACTION_LIBRARY', 'GENERIC_VFX_LIBRARY', 'HUMANOID_64_BASE', 'REQUIRED_LAYER_POSES',
    'V2ValidationError', 'canonicalHash', 'canonicalStringify', 'createHumanoid64WhiteboxBundle',
    'hashBytes', 'resolvePose', 'resolveV2Bundle', 'validateActionExtension', 'validateV2Bundle',
  ]) {
    assert.notEqual(runtime[name], undefined, `${name} is exported`);
  }
  for (const legacy of ['validateBundle', 'validateCapabilities', 'resolveClipId', 'sampleClipState']) {
    assert.equal(runtime[legacy], undefined, `${legacy} is not exported`);
  }
});
