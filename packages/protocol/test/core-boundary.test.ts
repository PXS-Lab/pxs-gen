import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { validateBundle } from '../src/validate.ts';
import { SCHEMA_VERSION } from '../src/schema-version.ts';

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

test('extension payloads stay outside the core bundle shape', () => {
  const result = validateBundle({
    schemaVersion: SCHEMA_VERSION,
    id: 'boundary.hero',
    rig: {
      id: 'humanoid.standard',
      referenceHeight: 1,
      facing: { mode: '4dir', canonicalDirection: 'e' },
      sockets: { root: { pivot: [0, 0, 0] } },
      slots: { body: { socket: 'root', group: 'body', required: true } },
      extensions: { 'pxs.rig2d': { cells: [] } },
    },
    palette: {
      id: 'hero',
      name: 'Hero',
      slots: { armor: { baseColor: [80, 120, 200, 255] } },
      extensions: { 'pxs.shading2d': { outline: 'ink' } },
    },
    parts: {
      torso: { id: 'torso', name: 'Torso', slot: 'body', representations: { 'pxs-2d': { grid: ['A'] } } },
    },
    actions: { idle: { id: 'idle', priority: 0, loop: true, clipId: 'idle' } },
    clips: { idle: { id: 'idle', loop: true, frames: [{ durationMs: 100, sockets: {} }] } },
    equipment: { body: 'torso' },
  } as never);
  assert.equal(result.ok, true, 'backend payloads under extensions are not core fields');

  const leaked = validateBundle({
    schemaVersion: SCHEMA_VERSION,
    id: 'boundary.hero',
    rig: {
      id: 'humanoid.standard',
      referenceHeight: 1,
      facing: { mode: '4dir', canonicalDirection: 'e' },
      sockets: { root: { pivot: [0, 0, 0] } },
      slots: { body: { socket: 'root', group: 'body' } },
    },
    palette: { id: 'hero', name: 'Hero', slots: {} },
    parts: { torso: { id: 'torso', name: 'Torso', slot: 'body', grid: ['A'], representations: {} } },
    actions: {},
    clips: {},
    equipment: {},
  } as never);
  assert.equal(leaked.ok, false);
  assert.ok(leaked.issues.some((issue) => issue.code === 'KEY_UNKNOWN' && issue.path === 'parts.torso.grid'));
});
