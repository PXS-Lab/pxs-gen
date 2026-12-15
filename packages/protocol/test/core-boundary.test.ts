import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

import type { CharacterBundle } from '../src/types.ts';
import { validateBundle } from '../src/validate.ts';
import type { ValidationResult } from '../src/validate.ts';
import { SCHEMA_STATUS, SCHEMA_VERSION } from '../src/schema-version.ts';
import { SHARED_BUNDLE } from '../../../fixtures/shared-character.ts';

const FORBIDDEN_KEYS = [
  'grid', 'anchor', 'symbols', 'noOutline', 'cellWidth', 'cellHeight', 'groundY',
  'pixelsPerUnit', 'ink', 'ramp', 'ramps', 'slotRamps', 'defaultOutlineStyle',
  'outline', 'batches', 'outlinePolicy', 'squareBottomCorners', 'clipRule',
  'mirror2D', 'flipX',
];

const CORE_OBJECT_PATHS = [
  '', 'rig', 'rig.facing', 'rig.facing.fallbackMap.w', 'rig.sockets.root',
  'rig.slots.body', 'palette', 'palette.slots.armor', 'parts.torso',
  'parts.torso.visibility', 'parts.torso.asymmetric',
  'parts.torso.slotColorOverrides.special', 'actions.idle', 'actions.idle.clipRules.0',
  'actions.idle.phases.0', 'actions.idle.events.0', 'actions.idle.volumes.0',
  'actions.idle.volumes.0.shape', 'actions.idle.combo', 'actions.idle.combo.branches.0',
  'actions.idle.canInterrupt', 'actions.idle.interruptibleBy', 'clips.idle',
  'clips.idle.frames.0', 'clips.idle.frames.0.sockets.hand',
  'clips.idle.facingClips.e.0', 'clips.idle.facingClips.e.0.sockets.hand',
];

function coreFixture(): Json {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: 'boundary.hero',
    rig: {
      id: 'humanoid.standard', referenceHeight: 1, motionScale: 1,
      facing: { mode: '4dir', canonicalDirection: 'e', fallbackMap: { w: { source: 'e' } } },
      sockets: {
        root: { pivot: [0, 0, 0] },
        hand: { parent: 'root', pivot: [0.2, 0.4, 0] },
      },
      slots: {
        body: { socket: 'root', group: 'body', required: true },
        weapon: { socket: 'hand', group: 'gear', actionOverridePriority: 10 },
      },
    },
    palette: {
      id: 'hero', uid: 'palette-hero', name: 'Hero',
      slots: { armor: { baseColor: [80, 120, 200, 255], tags: ['metal'] } },
    },
    parts: {
      torso: {
        id: 'torso', uid: 'part-torso', name: 'Torso', slot: 'body', tags: ['body'],
        hidesSlots: [],
        visibility: {
          whenActionTags: ['idle'], poseIn: ['default'], poseNotIn: ['strike'],
          hideWhenEquipmentHidden: false,
        },
        asymmetric: { mirrorPolicy: 'allow' }, actionOverrides: {},
        slotColorOverrides: { special: { baseColor: [1, 2, 3, 255] } },
        representations: {
          'pxs-2d': {
            anchor: [0, 0], grid: ['A'],
            symbols: { A: { kind: 'color', slot: 'armor', shade: 2 } },
          },
        },
      },
      blade: { id: 'blade', name: 'Blade', slot: 'weapon', tags: ['weapon'], representations: {} },
    },
    actions: {
      idle: {
        id: 'idle', name: 'Idle', tags: ['idle'], priority: 0, loop: true,
        durationMs: 100, maxDurationMs: 200,
        canInterrupt: { targetTags: ['idle'], lowerPriorityOnly: true },
        interruptibleBy: { afterMs: 0, tags: ['idle'], higherPriorityOnly: false },
        clipId: 'idle',
        clipRules: [{ whenPartTags: ['weapon'], whenFacing: 'e', clipId: 'idle' }],
        phases: [{ name: 'windup', startMs: 0, endMs: 50 }],
        events: [{ id: 'ev', atMs: 10, type: 'sound', payload: {} }],
        volumes: [{
          id: 'hit', kind: 'hitbox', startMs: 0, endMs: 50, socket: 'hand',
          shape: { type: 'box', center: [0, 0, 0], size: [1, 1, 1] },
        }],
        combo: { windowStartMs: 0, windowEndMs: 100, branches: [{ inputTag: 'idle', nextActionId: 'idle' }] },
        extensions: {},
      },
    },
    clips: {
      idle: {
        id: 'idle', uid: 'clip-idle', name: 'Idle', loop: true,
        frames: [{
          durationMs: 100,
          sockets: {
            hand: {
              translate: [0, 0, 0], rotate: [0, 0, 0], scale: [1, 1, 1],
              pose: 'default', partOverride: null, hidden: false, easing: 'step',
            },
          },
        }],
        facingClips: { e: [{ durationMs: 100, sockets: { hand: { pose: 'default' } } }] },
        extensions: {},
      },
    },
    equipment: { body: 'torso', weapon: 'blade' },
    actionMap: { idle_action: 'idle' },
  };
}

type Json = Record<string, any>;

function objectAt(root: Json, path: string): Json {
  let current: Json = root;
  if (path === '') return current;
  for (const segment of path.split('.')) {
    const next = current[segment];
    assert.ok(next && typeof next === 'object', `${path} resolves to an object`);
    current = next as Json;
  }
  return current;
}

function validate(bundle: Json): ValidationResult {
  return validateBundle(bundle as unknown as CharacterBundle);
}

test('every fully populated core object rejects all forbidden keys', () => {
  const baseline = validate(coreFixture());
  assert.equal(baseline.ok, true, 'the comprehensive fixture is valid before injection');
  assert.deepEqual(baseline.issues, [], 'the comprehensive fixture is valid before injection');
  for (const path of CORE_OBJECT_PATHS) {
    for (const key of FORBIDDEN_KEYS) {
      const bundle = coreFixture();
      objectAt(bundle, path)[key] = 1;
      const expectedPath = path === '' ? key : `${path}.${key}`;
      const result = validate(bundle);
      assert.ok(
        result.issues.some((issue) => issue.code === 'KEY_UNKNOWN' && issue.path === expectedPath),
        `${expectedPath} is rejected as KEY_UNKNOWN`,
      );
    }
  }
});

test('backend payloads are accepted only under extensions', () => {
  const bundle = coreFixture();
  bundle.rig.extensions = { 'pxs.rig2d': { batches: [] } };
  bundle.palette.extensions = { 'pxs.shading2d': { outline: 'ink' } };
  const result = validate(bundle);
  assert.equal(result.ok, true, 'backend payloads under extensions are not core fields');
});

const SRC_DIR = fileURLToPath(new URL('../src/', import.meta.url));
const VOXEL_SRC_DIR = fileURLToPath(new URL('../../voxel-fixture/src/', import.meta.url));
const DOM_OR_CANVAS_GLOBALS = new Set([
  'window', 'document', 'navigator', 'self', 'HTMLElement', 'HTMLCanvasElement',
  'HTMLImageElement', 'Image', 'ImageData', 'OffscreenCanvas',
  'CanvasRenderingContext2D', 'OffscreenCanvasRenderingContext2D',
  'WebGLRenderingContext', 'requestAnimationFrame', 'cancelAnimationFrame',
  'DOMMatrix', 'DOMParser', 'XMLSerializer', 'localStorage', 'sessionStorage',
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
      node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)
    ) specifiers.push(node.moduleSpecifier.text);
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
  const partGrid = structuredClone(SHARED_BUNDLE) as Record<string, any>;
  partGrid.parts.body.grid = ['A'];
  const gridResult = validateBundle(partGrid as unknown as typeof SHARED_BUNDLE);
  assert.equal(gridResult.ok, false);
  assert.ok(gridResult.issues.some((issue) => issue.code === 'KEY_UNKNOWN' && issue.path === 'parts.body.grid'));
});

test('schema marker is stable at pxs-gen/1.0', () => {
  assert.equal(SCHEMA_VERSION, 'pxs-gen/1.0');
  assert.equal(SCHEMA_STATUS, 'stable');
});
