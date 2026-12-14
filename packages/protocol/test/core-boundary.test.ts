import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

import { SCHEMA_STATUS, SCHEMA_VERSION } from '../src/schema-version.ts';
import { validateBundle } from '../src/validate.ts';
import { SHARED_BUNDLE } from '../../../fixtures/shared-character.ts';

/**
 * The forbidden-key list is signed in specs/slice-a.md § Core and 2D boundary.
 * A core type that declares one of these keys leaks a backend into the protocol.
 */
const FORBIDDEN_KEYS = [
  'grid',
  'anchor',
  'symbols',
  'noOutline',
  'cellWidth',
  'cellHeight',
  'groundY',
  'pixelsPerUnit',
  'ink',
  'ramp',
  'ramps',
  'slotRamps',
  'defaultOutlineStyle',
  'outline',
  'batches',
  'outlinePolicy',
  'squareBottomCorners',
  'clipRule',
  'mirror2D',
  'flipX',
];

/**
 * Core types signed in specs/slice-a.md § Core API surface, grouped by the module
 * that owns each declaration. Modules a later task still owes are skipped, so this
 * check grows into the full surface without an edit.
 */
const CORE_TYPES_BY_MODULE: Record<string, readonly string[]> = {
  'types.ts': [
    'Vec3',
    'RGBA',
    'DirectionId',
    'CoordinateContract',
    'FacingSpec',
    'RigSocketDef',
    'RigSlotDef',
    'RigArchetype',
    'MaterialSlotDef',
    'MaterialPalette',
    'PartVisibilityPredicate',
    'PartAsset',
    'ActionSpec',
    'ClipSpec',
    'ClipKeyframe',
    'SocketChannelTransform',
    'CharacterBundle',
  ],
  'capabilities.ts': ['RenderStyleDescriptor'],
  'routing.ts': ['ActionResolution', 'ClipState'],
};

const SRC_DIR = fileURLToPath(new URL('../src/', import.meta.url));
const PRESENT_MODULES = Object.keys(CORE_TYPES_BY_MODULE).filter((file) => existsSync(SRC_DIR + file));
const SOURCE_FILES = readdirSync(SRC_DIR).filter((file) => file.endsWith('.ts'));

const program = ts.createProgram(
  SOURCE_FILES.map((file) => SRC_DIR + file),
  {
    strict: true,
    noEmit: true,
    target: ts.ScriptTarget.ES2023,
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    skipLibCheck: true,
    allowImportingTsExtensions: true,
    types: [],
  },
);
const checker = program.getTypeChecker();

function declaredType(file: string, name: string): ts.Type {
  const source = program.getSourceFile(SRC_DIR + file);
  assert.ok(source, `${file} not found in program`);
  for (const statement of source.statements) {
    if (
      (ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement)) &&
      statement.name.text === name
    ) {
      const symbol = checker.getSymbolAtLocation(statement.name);
      assert.ok(symbol, `no symbol for ${name}`);
      return checker.getDeclaredTypeOfSymbol(symbol);
    }
  }
  assert.fail(`missing declared type ${name} in ${file}`);
}

/** Collect every directly declared property name reachable from a type. */
function propertyNames(root: ts.Type): string[] {
  const names: string[] = [];
  const seen = new Set<ts.Type>();
  const walk = (type: ts.Type): void => {
    if (type.isUnionOrIntersection()) {
      for (const member of type.types) walk(member);
      return;
    }
    if (
      type.flags &
      (ts.TypeFlags.StringLike |
        ts.TypeFlags.NumberLike |
        ts.TypeFlags.BooleanLike |
        ts.TypeFlags.BigIntLike |
        ts.TypeFlags.ESSymbolLike |
        ts.TypeFlags.Null |
        ts.TypeFlags.Undefined |
        ts.TypeFlags.Any |
        ts.TypeFlags.Unknown |
        ts.TypeFlags.Never |
        ts.TypeFlags.Void |
        ts.TypeFlags.EnumLike)
    ) {
      return;
    }
    if (seen.has(type)) return;
    seen.add(type);
    if (checker.isArrayType(type) || checker.isTupleType(type)) {
      for (const argument of checker.getTypeArguments(type as ts.TypeReference)) walk(argument);
      return;
    }
    for (const property of type.getProperties()) {
      names.push(property.getName());
      const declaration = property.valueDeclaration ?? property.declarations?.[0];
      if (declaration) walk(checker.getTypeOfSymbolAtLocation(property, declaration));
    }
    for (const index of checker.getIndexInfosOfType(type)) walk(index.type);
  };
  walk(root);
  return names;
}

test('every core type of a present module is declared there', () => {
  for (const file of PRESENT_MODULES) {
    for (const name of CORE_TYPES_BY_MODULE[file]!) assert.doesNotThrow(() => declaredType(file, name));
  }
});

test('no core type declares a backend-specific key, nested signatures included', () => {
  const hits: string[] = [];
  let walked = 0;
  for (const file of PRESENT_MODULES) {
    for (const name of CORE_TYPES_BY_MODULE[file]!) {
      for (const property of propertyNames(declaredType(file, name))) {
        walked += 1;
        if (FORBIDDEN_KEYS.includes(property)) hits.push(`${file}:${name}.${property}`);
      }
    }
  }
  assert.ok(walked > 0, 'boundary walk inspected no property');
  assert.deepEqual(hits, []);
});

test('extension payload types keep the backend keys out of core', () => {
  const rig2d = propertyNames(declaredType('extensions.ts', 'PxsRig2DExtension'));
  assert.ok(rig2d.includes('batches'));
  assert.ok(rig2d.includes('defaultProjection'));
  assert.ok(rig2d.includes('facingMirrors'));
  const shading2d = propertyNames(declaredType('extensions.ts', 'PxsShading2DExtension'));
  assert.ok(shading2d.includes('defaultOutlineStyle'));
  assert.ok(shading2d.includes('slotRamps'));
});

test('core modules import nothing but their sibling modules', () => {
  for (const file of ['types.ts', 'schema-version.ts', 'validate.ts', 'extensions.ts']) {
    const source = ts.createSourceFile(file, readFileSync(SRC_DIR + file, 'utf8'), ts.ScriptTarget.ES2023, true);
    for (const statement of source.statements) {
      if ((ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)) && statement.moduleSpecifier) {
        assert.ok(ts.isStringLiteral(statement.moduleSpecifier), `${file} has a computed module specifier`);
        const specifier = statement.moduleSpecifier.text;
        assert.match(specifier, /^\.\/[\w.-]+\.ts$/, `${file} imports ${specifier}`);
        assert.doesNotMatch(specifier, /pixel|dom|@pixel-engine/i, `${file} imports ${specifier}`);
      }
    }
  }
});

test('core modules touch no DOM global and the tsconfig lib excludes DOM', () => {
  for (const file of ['types.ts', 'schema-version.ts', 'validate.ts', 'extensions.ts']) {
    const text = readFileSync(SRC_DIR + file, 'utf8');
    assert.doesNotMatch(text, /\b(window|document|navigator|HTMLElement|CanvasRenderingContext2D)\b/, file);
  }
  const base = JSON.parse(readFileSync(fileURLToPath(new URL('../../../tsconfig.base.json', import.meta.url)), 'utf8'));
  assert.ok(Array.isArray(base.compilerOptions.lib), 'tsconfig.base.json must pin lib');
  for (const lib of base.compilerOptions.lib) assert.doesNotMatch(lib, /dom/i);
});

const VOXEL_SRC_DIR = fileURLToPath(new URL('../../voxel-fixture/src/', import.meta.url));
const DOM_OR_CANVAS_GLOBALS = new Set([
  'window',
  'document',
  'navigator',
  'self',
  'HTMLElement',
  'HTMLCanvasElement',
  'HTMLImageElement',
  'Image',
  'ImageData',
  'OffscreenCanvas',
  'CanvasRenderingContext2D',
  'OffscreenCanvasRenderingContext2D',
  'WebGLRenderingContext',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'DOMMatrix',
  'DOMParser',
  'XMLSerializer',
  'localStorage',
  'sessionStorage',
]);

function sourceFilesUnder(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...sourceFilesUnder(path));
    else if (entry.name.endsWith('.ts')) files.push(path);
  }
  return files;
}

function parseSource(file: string): ts.SourceFile {
  return ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.ES2023, true);
}

function moduleSpecifiers(source: ts.SourceFile): string[] {
  const specifiers: string[] = [];
  const visit = (node: ts.Node): void => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      specifiers.push(node.moduleSpecifier.text);
    }
    if (ts.isCallExpression(node)) {
      const isDynamicImport = node.expression.kind === ts.SyntaxKind.ImportKeyword;
      const isRequire = ts.isIdentifier(node.expression) && node.expression.text === 'require';
      const first = node.arguments[0];
      if ((isDynamicImport || isRequire) && first && ts.isStringLiteral(first)) specifiers.push(first.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return specifiers;
}

function identifiers(source: ts.SourceFile): string[] {
  const names: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isIdentifier(node)) names.push(node.text);
    ts.forEachChild(node, visit);
  };
  visit(source);
  return names;
}

test('core and voxel source import no Pixel, DOM, canvas or @pixel-engine module', () => {
  assert.ok(existsSync(VOXEL_SRC_DIR), 'packages/voxel-fixture/src exists');
  const files = [...sourceFilesUnder(SRC_DIR), ...sourceFilesUnder(VOXEL_SRC_DIR)];
  const voxelFiles = files.filter((file) => file.startsWith(VOXEL_SRC_DIR));
  assert.ok(voxelFiles.length > 0, 'packages/voxel-fixture/src has source files');
  for (const file of files) {
    const source = parseSource(file);
    for (const specifier of moduleSpecifiers(source)) {
      assert.doesNotMatch(specifier, /pixel|@pixel-engine/i, `${file} imports ${specifier}`);
    }
    for (const name of identifiers(source)) {
      assert.ok(!DOM_OR_CANVAS_GLOBALS.has(name), `${file} references DOM or canvas global ${name}`);
    }
  }
});

test('protocol declares no runtime dependency', () => {
  const manifest = JSON.parse(readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8')) as {
    dependencies?: Record<string, string>;
    optionalDependencies?: Record<string, string>;
    peerDependencies?: Record<string, string>;
  };
  assert.deepEqual(Object.keys(manifest.dependencies ?? {}), []);
  assert.deepEqual(Object.keys(manifest.optionalDependencies ?? {}), []);
  assert.deepEqual(Object.keys(manifest.peerDependencies ?? {}), []);
});

test('validateBundle accepts SHARED_BUNDLE and rejects 2D keys on core objects', () => {
  const valid = validateBundle(SHARED_BUNDLE, 'strict');
  assert.deepEqual(valid.issues, []);
  assert.equal(valid.ok, true);

  const rigAnchor = structuredClone(SHARED_BUNDLE) as Record<string, any>;
  rigAnchor.rig.anchor = [0, 0];
  const anchorResult = validateBundle(rigAnchor as unknown as typeof SHARED_BUNDLE);
  assert.equal(anchorResult.ok, false);
  assert.ok(
    anchorResult.issues.some((issue) => issue.code === 'KEY_UNKNOWN' && issue.path === 'rig.anchor'),
    JSON.stringify(anchorResult.issues),
  );

  const partGrid = structuredClone(SHARED_BUNDLE) as Record<string, any>;
  partGrid.parts.body.grid = ['A'];
  const gridResult = validateBundle(partGrid as unknown as typeof SHARED_BUNDLE);
  assert.equal(gridResult.ok, false);
  assert.ok(
    gridResult.issues.some((issue) => issue.code === 'KEY_UNKNOWN' && issue.path === 'parts.body.grid'),
    JSON.stringify(gridResult.issues),
  );
});

test('schema marker is stable at pxs-gen/1.0', () => {
  assert.equal(SCHEMA_VERSION, 'pxs-gen/1.0');
  assert.equal(SCHEMA_STATUS, 'stable');
});
