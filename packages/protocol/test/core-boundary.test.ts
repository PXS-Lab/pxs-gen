import test from 'node:test';
import assert from 'node:assert/strict';

import type { CharacterBundle } from '../src/types.ts';
import { validateBundle } from '../src/validate.ts';
import type { ValidationResult } from '../src/validate.ts';
import { SCHEMA_VERSION } from '../src/schema-version.ts';

type Json = Record<string, any>;

/** The forbidden-key list is signed in specs/slice-a.md § Core and 2D boundary. */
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

function baseBundle(): Json {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: 'boundary.hero',
    rig: {
      id: 'humanoid.standard',
      referenceHeight: 1,
      facing: { mode: '4dir', canonicalDirection: 'e' },
      sockets: { root: { pivot: [0, 0, 0] } },
      slots: { body: { socket: 'root', group: 'body' } },
    },
    palette: { id: 'hero', name: 'Hero', slots: { armor: { baseColor: [80, 120, 200, 255] } } },
    parts: { torso: { id: 'torso', name: 'Torso', slot: 'body', representations: {} } },
    actions: { idle: { id: 'idle', priority: 0, loop: true, clipId: 'idle' } },
    clips: { idle: { id: 'idle', loop: true, frames: [{ durationMs: 100, sockets: {} }] } },
    equipment: { body: 'torso' },
  };
}

function validate(edit: (bundle: Json) => void): ValidationResult {
  const bundle = baseBundle();
  edit(bundle);
  return validateBundle(bundle as unknown as CharacterBundle);
}

test('backend payloads are accepted only under extensions', () => {
  const extended = validate((bundle) => {
    bundle.rig.extensions = { 'pxs.rig2d': { cells: [], batches: [] } };
    bundle.palette.extensions = { 'pxs.shading2d': { outline: 'ink' } };
  });
  assert.equal(extended.ok, true, 'backend payloads under extensions are not core fields');

  for (const key of FORBIDDEN_KEYS) {
    const leaked = validate((bundle) => {
      bundle.parts.torso[key] = 1;
    });
    assert.equal(leaked.ok, false, `${key} on a core part is rejected`);
    assert.ok(
      leaked.issues.some((issue) => issue.code === 'KEY_UNKNOWN' && issue.path === `parts.torso.${key}`),
      `${key} reports KEY_UNKNOWN at parts.torso.${key}`,
    );
  }
});

test('nested backend keys are rejected outside extensions', () => {
  const rigLeak = validate((bundle) => {
    bundle.rig.batches = [];
  });
  assert.ok(rigLeak.issues.some((issue) => issue.code === 'KEY_UNKNOWN' && issue.path === 'rig.batches'));

  const paletteLeak = validate((bundle) => {
    bundle.palette.slotRamps = {};
  });
  assert.ok(paletteLeak.issues.some((issue) => issue.code === 'KEY_UNKNOWN' && issue.path === 'palette.slotRamps'));

  const clipLeak = validate((bundle) => {
    bundle.clips.idle.frames[0].sockets.root = { mirror2D: true };
  });
  assert.ok(
    clipLeak.issues.some(
      (issue) => issue.code === 'KEY_UNKNOWN' && issue.path === 'clips.idle.frames.0.sockets.root.mirror2D',
    ),
  );
});
