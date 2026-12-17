import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

import * as entry from '../src/index.ts';

const ENTRY = fileURLToPath(new URL('../src/index.ts', import.meta.url));
const SRC_DIR = fileURLToPath(new URL('../src/', import.meta.url));

const V2_EXPORTS = [
  'ComposedFrame', 'PoseCoverage', 'ResolvedRamp', 'StructuralDiagnostic', 'V2ActionFrames',
  'V2Character', 'V2CompileOptions', 'V2Frame', 'V2LayerTransform',
  'V2LayerTransforms', 'V2ScenePart', 'compileV2Bundle', 'compileV2Character',
  'composeV2Frame', 'diagnoseV2Character', 'resolveColorRamp',
];

const LEGACY_EXPORTS = [
  'BakedCharacter', 'BakedCharacterBank', 'BakedVariant', 'BankError', 'BankStats',
  'BankVariant', 'Cell', 'CompiledCharacterBank', 'LiveCharacterBank',
  'PixelBuffer', 'PixelCharacter', 'PixelCompileError', 'PixelCompileOptions',
  'PixelFrame', 'PixelSymbol', 'PlacedCell', 'Projection2D', 'Pxs2DPayload',
  'RgbaAtlas', 'RgbaFrame', 'bakeCharacter', 'compileHashOf',
  'compilePixelCharacter', 'contentHashOf', 'projectPoint', 'socketPosition',
];

const LEGACY_MODULES = ['compile.ts', 'bank.ts', 'live-bank.ts', 'atlas.ts'];
const RETAINED_HELPERS = ['raster.ts', 'outline.ts', 'ramp.ts'];

function moduleExportNames(entry: string): string[] {
  const program = ts.createProgram([entry], {
    target: ts.ScriptTarget.ES2023,
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    allowImportingTsExtensions: true,
  });
  const checker = program.getTypeChecker();
  const sourceFile = program.getSourceFile(entry);
  const symbol = sourceFile && checker.getSymbolAtLocation(sourceFile);
  assert.ok(symbol, `program resolved ${entry}`);
  return checker.getExportsOfModule(symbol).map((exported) => exported.getName()).sort();
}

test('pixel entry exposes only the v2 compiler, diagnostics and types', () => {
  assert.deepEqual(moduleExportNames(ENTRY), [...V2_EXPORTS].sort());
});

test('pixel entry has no legacy compile, bank or projected exports', () => {
  const names = new Set(moduleExportNames(ENTRY));
  for (const legacy of LEGACY_EXPORTS) {
    assert.ok(!names.has(legacy), `legacy export ${legacy} is absent from the pixel entry`);
  }
});

test('legacy pixel modules are deleted and only v2 helpers remain', () => {
  for (const moduleName of LEGACY_MODULES) {
    assert.ok(!existsSync(`${SRC_DIR}${moduleName}`), `legacy pixel module ${moduleName} is deleted`);
  }
  for (const helper of RETAINED_HELPERS) {
    assert.ok(existsSync(`${SRC_DIR}${helper}`), `v2 helper ${helper} remains`);
  }
});

test('pixel entry exposes v2 runtime values', () => {
  const runtime = entry as Record<string, unknown>;
  for (const name of ['compileV2Bundle', 'compileV2Character', 'composeV2Frame', 'diagnoseV2Character', 'resolveColorRamp']) {
    assert.equal(typeof runtime[name], 'function', `${name} is exported`);
  }
  for (const legacy of ['compilePixelCharacter', 'BakedCharacterBank', 'LiveCharacterBank', 'bakeCharacter']) {
    assert.equal(runtime[legacy], undefined, `${legacy} is not exported`);
  }
});
