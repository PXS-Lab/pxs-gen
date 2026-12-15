/**
 * Backend fitness: a bundle is compilable only for a backend and render style
 * that can actually draw it.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { SCHEMA_VERSION } from '../src/schema-version.ts';
import type { CharacterBundle } from '../src/types.ts';
import type { ValidationResult } from '../src/validate.ts';
import { registerExtensionValidator } from '../src/extensions.ts';
import { RENDER_STYLES, validateCapabilities } from '../src/capabilities.ts';

type Json = Record<string, any>;

function baseBundle(): Json {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: 'cap.hero',
    rig: {
      id: 'humanoid.standard',
      referenceHeight: 1,
      facing: { mode: '4dir', canonicalDirection: 'e' },
      sockets: {
        root: { pivot: [0, 0, 0] },
        hand: { parent: 'root', pivot: [0.2, 0.4, 0] },
      },
      slots: { body: { socket: 'root', group: 'body', required: true } },
      extensions: {
        'pxs.rig2d': {
          defaultProjection: { cellWidth: 64, cellHeight: 64, groundY: 50, pixelsPerUnit: 32 },
          batches: [{ id: 'main', slots: ['body'] }],
        },
      },
    },
    palette: {
      id: 'hero',
      name: 'Hero',
      slots: { armor: { baseColor: [80, 120, 200, 255] } },
      extensions: { 'pxs.shading2d': { defaultOutlineStyle: 'classic_ink' } },
    },
    parts: {
      torso: {
        id: 'torso',
        name: 'Torso',
        slot: 'body',
        representations: { 'pxs-2d': { grid: ['a'] }, 'vox-3d': { voxels: [[0, 0, 0, 'armor']] } },
      },
    },
    actions: { idle: { id: 'idle', priority: 0, loop: true, clipId: 'idle' } },
    clips: { idle: { id: 'idle', loop: true, frames: [{ durationMs: 100, sockets: { hand: { pose: 'relaxed' } } }] } },
    equipment: { body: 'torso' },
  };
}

const style = (id: string) => {
  const found = RENDER_STYLES.find((entry) => entry.id === id);
  assert.ok(found, `render style ${id} is not declared`);
  return found;
};

function check(mutate: (bundle: Json) => void, id: string, mode?: 'lenient' | 'strict'): ValidationResult {
  const bundle = baseBundle();
  mutate(bundle);
  return validateCapabilities(bundle as CharacterBundle, 'pxs-2d', style(id), mode);
}

const codes = (result: ValidationResult): string[] => result.issues.map((issue) => issue.code);
const count = (result: ValidationResult, code: string): number => codes(result).filter((entry) => entry === code).length;

test('pxs-2d rejects a frame with a non-zero rotate', () => {
  const result = check((bundle) => {
    bundle.clips.idle.frames[0].sockets.hand = { rotate: [0, 0.5, 0] };
  }, 'classic_ink');
  assert.equal(result.ok, false);
  assert.equal(count(result, 'CAP_UNSUPPORTED_CHANNEL'), 1);
});

test('pxs-2d rejects a frame with a non-unit scale', () => {
  const result = check((bundle) => {
    bundle.clips.idle.frames[0].sockets.hand = { scale: [2, 2, 1] };
  }, 'classic_ink');
  assert.equal(result.ok, false);
  assert.equal(count(result, 'CAP_UNSUPPORTED_CHANNEL'), 1);
});

test('pxs-2d rejects a frame with translate[2] outside zero', () => {
  const result = check((bundle) => {
    bundle.clips.idle.frames[0].sockets.hand = { translate: [0, 0, 0.25] };
  }, 'classic_ink');
  assert.equal(result.ok, false);
  assert.equal(count(result, 'CAP_UNSUPPORTED_CHANNEL'), 1);
});

test('vox-3d accepts the rotate clip that pxs-2d refuses', () => {
  const bundle = baseBundle();
  bundle.clips.idle.frames[0].sockets.hand = { rotate: [0, 0.5, 0] };
  bundle.palette.extensions['pxs.pbr'] = { defaultShading: 'pbr' };
  const result = validateCapabilities(bundle as CharacterBundle, 'vox-3d', style('pbr'), 'strict');
  assert.deepEqual(result.issues, []);
  assert.equal(result.ok, true);
});

test('a style that does not target the backend fails once', () => {
  const bundle = baseBundle();
  const result = validateCapabilities(bundle as CharacterBundle, 'vox-3d', style('classic_ink'), 'strict');
  assert.equal(result.ok, false);
  assert.equal(count(result, 'CAP_STYLE_BACKEND'), 1);
});

test('an equipped part without the backend representation fails once', () => {
  const result = check((bundle) => {
    delete bundle.parts.torso.representations['pxs-2d'];
  }, 'classic_ink');
  assert.equal(result.ok, false);
  assert.equal(count(result, 'CAP_MISSING_REPRESENTATION'), 1);
});

test('a style whose required extension is absent fails once', () => {
  const result = check((bundle) => {
    delete bundle.palette.extensions['pxs.shading2d'];
  }, 'sel_out_unified');
  assert.equal(result.ok, false);
  assert.equal(count(result, 'CAP_MISSING_EXTENSION'), 1);
});

test('strict mode rejects unknown extension vocabulary, lenient mode keeps it', () => {
  const mutate = (bundle: Json) => {
    bundle.palette.extensions['pxs.unknown'] = { anything: true };
  };
  const lenient = check(mutate, 'classic_ink');
  assert.equal(lenient.ok, true);
  assert.ok(codes(lenient).includes('unknown_preserved'));
  const strict = check(mutate, 'classic_ink', 'strict');
  assert.equal(strict.ok, false);
  assert.ok(codes(strict).includes('unknown_preserved'));
});

test('pxs.pbr slotParams shape failures report EXT_SHAPE and invalidate the required extension', () => {
  const bundle = baseBundle();
  bundle.palette.extensions['pxs.pbr'] = {
    defaultShading: 'pbr',
    slotParams: { armor: { roughness: Number.NaN, emissive: 'bad' } },
  };
  const result = validateCapabilities(bundle as CharacterBundle, 'vox-3d', style('pbr'), 'strict');
  assert.equal(result.ok, false);
  assert.ok(
    result.issues.some((issue) => issue.code === 'EXT_SHAPE' && issue.path === 'pxs.pbr.slotParams.armor.roughness'),
    JSON.stringify(result.issues),
  );
  assert.ok(
    result.issues.some((issue) => issue.code === 'EXT_SHAPE' && issue.path === 'pxs.pbr.slotParams.armor.emissive'),
    JSON.stringify(result.issues),
  );
  assert.ok(result.issues.some((issue) => issue.code === 'CAP_MISSING_EXTENSION'));
});

test('a supported cross-media bundle passes with no issues', () => {
  const result = check(() => {}, 'classic_ink', 'strict');
  assert.deepEqual(result.issues, []);
  assert.equal(result.ok, true);
});

test('CAP_MISSING_REPRESENTATION rejects partOverride targets without the backend representation', () => {
  const result = check((bundle) => {
    bundle.parts.blade = {
      id: 'blade',
      name: 'Blade',
      slot: 'weapon',
      representations: { 'vox-3d': { voxels: [[0, 0, 0, 'armor']] } },
    };
    bundle.rig.slots.weapon = { socket: 'hand', group: 'gear' };
    bundle.equipment.weapon = 'blade';
    bundle.clips.idle.frames[0].sockets.hand = { partOverride: 'blade' };
  }, 'classic_ink');
  assert.equal(result.ok, false);
  assert.equal(count(result, 'CAP_MISSING_REPRESENTATION'), 2);
});

test('CAP_MISSING_REPRESENTATION rejects null representations and unknown equipped parts', () => {
  const nullRepresentation = check((bundle) => {
    bundle.parts.torso.representations['pxs-2d'] = null;
  }, 'classic_ink');
  assert.equal(nullRepresentation.ok, false);
  assert.equal(count(nullRepresentation, 'CAP_MISSING_REPRESENTATION'), 1);

  const unknownPart = check((bundle) => {
    bundle.equipment.body = 'ghost';
  }, 'classic_ink');
  assert.equal(unknownPart.ok, false);
  assert.equal(count(unknownPart, 'CAP_MISSING_REPRESENTATION'), 1);
});

test('validateCapabilities returns error issues for a malformed direct bundle', () => {
  for (const field of ['rig', 'palette', 'parts', 'actions', 'clips', 'equipment']) {
    const bundle = baseBundle();
    delete bundle[field];
    const result = validateCapabilities(bundle as unknown as CharacterBundle, 'pxs-2d', style('classic_ink'));
    assert.equal(result.ok, false, `missing ${field} is an error`);
    assert.ok(
      result.issues.some((issue) => issue.code === 'CAP_MALFORMED_BUNDLE' && issue.path === field),
      `missing ${field} reports CAP_MALFORMED_BUNDLE at ${field}`,
    );
  }
  const notObject = validateCapabilities(null as unknown as CharacterBundle, 'pxs-2d', style('classic_ink'));
  assert.equal(notObject.ok, false);
  assert.ok(notObject.issues.some((issue) => issue.code === 'CAP_MALFORMED_BUNDLE' && issue.path === ''));
  const malformedSocket = check((bundle) => {
    bundle.clips.idle.frames[0].sockets.hand = null;
  }, 'classic_ink');
  assert.equal(malformedSocket.ok, true);
});

test('a failing dotted sibling does not invalidate a valid required extension', () => {
  registerExtensionValidator('pxs.shading2d.sibling', () => [
    { code: 'EXT_SHAPE', severity: 'error', path: 'pxs.shading2d.sibling.bad', message: 'bad sibling' },
  ]);
  const result = check((bundle) => {
    bundle.palette.extensions['pxs.shading2d.sibling'] = {};
  }, 'sel_out_unified');
  assert.ok(codes(result).includes('EXT_SHAPE'), 'the sibling failure is reported');
  assert.ok(
    !codes(result).includes('CAP_MISSING_EXTENSION'),
    'the valid pxs.shading2d extension remains valid despite the sibling error',
  );
});

test('a required extension that fails its own validation reports CAP_MISSING_EXTENSION', () => {
  const result = check((bundle) => {
    bundle.palette.extensions['pxs.shading2d'] = { defaultOutlineStyle: 'glow' };
  }, 'sel_out_unified');
  assert.ok(codes(result).includes('EXT_SHAPE'), 'the required extension failure is reported');
  assert.ok(
    codes(result).includes('CAP_MISSING_EXTENSION'),
    'an invalid pxs.shading2d extension is not accepted as valid',
  );
});

