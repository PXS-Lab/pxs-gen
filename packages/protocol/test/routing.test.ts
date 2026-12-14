/**
 * Pure, media-agnostic action and clip routing. No clock, no state machine:
 * callers own time and interruption, this module only resolves declarative data.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { SCHEMA_VERSION } from '../src/schema-version.ts';
import type { CharacterBundle } from '../src/types.ts';
import { validateBundle } from '../src/validate.ts';
import { resolveActionId, resolveClipId, sampleClipState } from '../src/routing.ts';

type Json = Record<string, any>;

function baseBundle(): Json {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: 'route.hero',
    rig: {
      id: 'humanoid.standard',
      referenceHeight: 1,
      facing: { mode: '4dir', canonicalDirection: 'e' },
      sockets: {
        root: { pivot: [0, 0, 0] },
        hand: { parent: 'root', pivot: [0.2, 0.4, 0] },
      },
      slots: {
        body: { socket: 'root', group: 'body', required: true },
        weapon: { socket: 'hand', group: 'gear', actionOverridePriority: 10 },
        offhand: { socket: 'hand', group: 'gear', actionOverridePriority: 5 },
      },
    },
    palette: { id: 'hero', name: 'Hero', slots: { armor: { baseColor: [80, 120, 200, 255] } } },
    parts: {
      torso: { id: 'torso', name: 'Torso', slot: 'body', representations: { 'pxs-2d': { grid: ['a'] } } },
      blade: {
        id: 'blade',
        name: 'Blade',
        slot: 'weapon',
        tags: ['sword'],
        actionOverrides: { attack: 'attack_slash' },
        representations: {},
      },
      shield: { id: 'shield', name: 'Shield', slot: 'offhand', tags: ['shield'], representations: {} },
    },
    actions: {
      idle: { id: 'idle', priority: 0, loop: true, clipId: 'idle' },
      walk: { id: 'walk', priority: 1, loop: true, clipId: 'walk' },
      attack: { id: 'attack', priority: 10, loop: false, tags: ['attack'], clipId: 'attack' },
      attack_slash: { id: 'attack_slash', priority: 10, loop: false, tags: ['attack'], clipId: 'attack' },
    },
    clips: {
      idle: { id: 'idle', loop: true, frames: [{ durationMs: 100, sockets: { hand: { pose: 'relaxed' } } }] },
      walk: { id: 'walk', loop: true, frames: [{ durationMs: 100, sockets: {} }] },
      attack: { id: 'attack', loop: false, frames: [{ durationMs: 100, sockets: {} }] },
    },
    equipment: { body: 'torso', weapon: 'blade', offhand: 'shield' },
  };
}

function asBundle(mutate: (bundle: Json) => void): CharacterBundle {
  const bundle = baseBundle();
  mutate(bundle);
  return bundle as CharacterBundle;
}

test('resolveActionId prefers an equipped part override, then actionMap, then the asset action', () => {
  const override = resolveActionId(asBundle((bundle) => {
    bundle.actionMap = { attack: 'walk' };
  }), 'attack');
  assert.deepEqual(override, { actionId: 'attack_slash', tier: 'part_override', source: 'blade' });

  const mapped = resolveActionId(asBundle((bundle) => {
    bundle.equipment.weapon = 'shield';
    bundle.actionMap = { attack: 'walk' };
  }), 'attack');
  assert.deepEqual(mapped, { actionId: 'walk', tier: 'action_map', source: 'actionMap' });

  const asset = resolveActionId(asBundle((bundle) => {
    bundle.equipment.weapon = 'shield';
  }), 'idle');
  assert.deepEqual(asset, { actionId: 'idle', tier: 'asset_actions', source: 'actions' });
});

test('prototype-chain names are never resolved as actions, clips or overrides', () => {
  const bundle = asBundle(() => {});
  assert.equal(resolveActionId(bundle, 'constructor'), null);
  assert.equal(resolveActionId(bundle, 'toString'), null);
  const emptyMaps = asBundle((mutable) => {
    mutable.actionMap = {};
    mutable.parts.torso.actionOverrides = {};
  });
  assert.equal(resolveActionId(emptyMaps, 'constructor'), null);
  const constructorClip = asBundle((mutable) => {
    mutable.actions.attack.clipId = 'constructor';
  });
  assert.throws(() => sampleClipState(constructorClip, 'attack', 0), /clip "constructor" is not declared/);
  assert.throws(() => sampleClipState(bundle, 'constructor', 0), /action "constructor" is not declared/);
});

test('resolveActionId returns null for an unknown logical id and ignores unequipped parts', () => {
  const bundle = asBundle((bundle) => {
    delete bundle.equipment.weapon;
  });
  assert.deepEqual(resolveActionId(bundle, 'attack'), { actionId: 'attack', tier: 'asset_actions', source: 'actions' });
  assert.deepEqual(resolveActionId(bundle, 'idle'), { actionId: 'idle', tier: 'asset_actions', source: 'actions' });
  assert.equal(resolveActionId(bundle, 'dance'), null);
});

test('equal-priority overrides are reported by validateBundle and still resolve deterministically', () => {
  const bundle = asBundle((mutable) => {
    mutable.rig.slots.offhand.actionOverridePriority = 10;
    mutable.parts.shield.actionOverrides = { attack: 'walk' };
  });
  const codes = validateBundle(bundle).issues.map((issue) => issue.code);
  assert.ok(codes.includes('ROUTE_AMBIGUOUS_OVERRIDE'));
  // Same priority, so the lower slot name ("offhand") wins.
  assert.deepEqual(resolveActionId(bundle, 'attack'), { actionId: 'walk', tier: 'part_override', source: 'shield' });
  assert.deepEqual(resolveActionId(bundle, 'attack'), resolveActionId(bundle, 'attack'));
});

test('resolveClipId picks the most specific clip rule, first in array order within a tier', () => {
  const action = {
    clipId: 'idle',
    clipRules: [
      { whenFacing: 'w' as const, clipId: 'walk' },
      { whenPartTags: ['sword'], clipId: 'attack' },
      { whenPartTags: ['sword'], whenFacing: 'e' as const, clipId: 'attack_slash' },
      { whenPartTags: ['sword'], whenFacing: 'e' as const, clipId: 'idle' },
    ],
  };
  const bundle = asBundle(() => {});
  assert.equal(resolveClipId(bundle, action as never, 'e'), 'attack_slash');
  // A part-tag rule outranks a facing-only rule even when the facing matches.
  assert.equal(resolveClipId(bundle, action as never, 'w'), 'attack');

  const catchAllFirst = {
    clipId: 'idle',
    clipRules: [
      { clipId: 'idle' },
      { whenFacing: 'w' as const, clipId: 'walk' },
      { whenPartTags: ['sword'], clipId: 'attack' },
    ],
  };
  assert.equal(resolveClipId(bundle, catchAllFirst as never, 'e'), 'attack', 'a part-tags rule beats an unconditional catch-all');
  const facingVsCatchAll = { clipId: 'idle', clipRules: [{ clipId: 'idle' }, { whenFacing: 'w' as const, clipId: 'walk' }] };
  assert.equal(resolveClipId(bundle, facingVsCatchAll as never, 'w'), 'walk', 'a facing rule beats an unconditional catch-all');
});

test('resolveClipId evaluates part-tag rules when facing is omitted', () => {
  const bundle = asBundle(() => {});
  const action = {
    clipId: 'idle',
    clipRules: [
      { whenFacing: 'w' as const, clipId: 'walk' },
      { whenPartTags: ['sword'], clipId: 'attack' },
    ],
  };
  assert.equal(resolveClipId(bundle, action as never), 'attack');
  const facingOnly = { clipId: 'idle', clipRules: [{ whenFacing: 'w' as const, clipId: 'walk' }] };
  assert.equal(resolveClipId(bundle, facingOnly as never), 'idle');
});

test('resolveClipId ignores malformed rules without throwing', () => {
  const bundle = asBundle(() => {});
  const malformed = {
    clipId: 'idle',
    clipRules: [null, { clipId: '' }, { clipId: 'attack', whenPartTags: 'sword' }, { whenFacing: 'w' }],
  };
  assert.equal(resolveClipId(bundle, malformed as never, 'w'), 'idle');
  const mixed = { clipId: 'idle', clipRules: [null, { whenFacing: 'w' as const, clipId: 'walk' }] };
  assert.equal(resolveClipId(bundle, mixed as never, 'w'), 'walk');
});

test('resolveClipId falls back to action.clipId when no rule matches', () => {
  const bundle = asBundle((mutable) => {
    delete mutable.equipment.weapon;
  });
  const action = { clipId: 'idle', clipRules: [{ whenPartTags: ['sword'], clipId: 'attack' }] };
  assert.equal(resolveClipId(bundle, action as never, 'e'), 'idle');
  const facingOnly = { clipId: 'idle', clipRules: [{ whenFacing: 'w' as const, clipId: 'walk' }] };
  assert.equal(resolveClipId(bundle, facingOnly as never, 'w'), 'walk');
  assert.equal(resolveClipId(bundle, facingOnly as never, 'e'), 'idle');
});

test('sampleClipState wraps elapsed time for a looping clip', () => {
  const bundle = asBundle((mutable) => {
    mutable.clips.walk = {
      id: 'walk',
      loop: true,
      frames: [
        { durationMs: 100, sockets: {} },
        { durationMs: 50, sockets: {} },
      ],
    };
  });
  assert.equal(sampleClipState(bundle, 'walk', 0).frameIndex, 0);
  assert.equal(sampleClipState(bundle, 'walk', 120).frameIndex, 1);
  assert.equal(sampleClipState(bundle, 'walk', 120).elapsedMsInFrame, 20);
  assert.equal(sampleClipState(bundle, 'walk', 300).frameIndex, 0);
  assert.equal(sampleClipState(bundle, 'walk', 300).elapsedMsInFrame, 0);
});

test('sampleClipState clamps elapsed time to the last frame for a non-looping clip', () => {
  const bundle = asBundle((mutable) => {
    mutable.clips.attack = {
      id: 'attack',
      loop: false,
      frames: [
        { durationMs: 100, sockets: {} },
        { durationMs: 50, sockets: {} },
      ],
    };
  });
  assert.equal(sampleClipState(bundle, 'attack', 40).frameIndex, 0);
  assert.equal(sampleClipState(bundle, 'attack', 120).frameIndex, 1);
  const clamped = sampleClipState(bundle, 'attack', 5_000);
  assert.equal(clamped.frameIndex, 1);
  assert.equal(clamped.elapsedMsInFrame, 50);
});

test('sampleClipState fills default transforms and reads a missing pose as default', () => {
  const bundle = asBundle((mutable) => {
    mutable.clips.idle.frames[0].sockets = {
      hand: { pose: 'strike', partOverride: null },
      root: { translate: [1, 2, 0] },
    };
  });
  const state = sampleClipState(bundle, 'idle', 0);
  assert.deepEqual(state.sockets.root, {
    translate: [1, 2, 0],
    rotate: [0, 0, 0],
    scale: [1, 1, 1],
    pose: 'default',
    hidden: false,
  });
  assert.equal(state.sockets.root.partOverride, undefined);
  assert.equal(state.sockets.hand.pose, 'strike');
  assert.equal(state.sockets.hand.partOverride, null);
  assert.deepEqual(state.sockets.hand.translate, [0, 0, 0]);
  assert.equal(state.sockets.hand.hidden, false);
});

test('sampleClipState uses part-tag clip rules when facing is omitted', () => {
  const bundle = asBundle((mutable) => {
    mutable.actions.walk.clipRules = [{ whenPartTags: ['sword'], clipId: 'attack' }];
    mutable.clips.attack.frames = [{ durationMs: 100, sockets: { hand: { pose: 'strike' } } }];
  });
  assert.equal(sampleClipState(bundle, 'walk', 0).sockets.hand.pose, 'strike');
  const facingRule = asBundle((mutable) => {
    mutable.actions.walk.clipRules = [{ whenFacing: 'w', clipId: 'attack' }];
    mutable.clips.attack.frames = [{ durationMs: 100, sockets: { hand: { pose: 'strike' } } }];
  });
  assert.equal(sampleClipState(facingRule, 'walk', 0).sockets.hand.pose, 'default');
});

test('sampleClipState prefers facingClips and is deep-equal across calls', () => {
  const bundle = asBundle((mutable) => {
    mutable.clips.idle.frames = [{ durationMs: 100, sockets: { hand: { pose: 'relaxed' } } }];
    mutable.clips.idle.facingClips = { w: [{ durationMs: 100, sockets: { hand: { pose: 'mirrored' } } }] };
  });
  assert.equal(sampleClipState(bundle, 'idle', 0, 'w').sockets.hand.pose, 'mirrored');
  assert.equal(sampleClipState(bundle, 'idle', 0, 'n').sockets.hand.pose, 'relaxed');
  assert.deepEqual(sampleClipState(bundle, 'idle', 0, 'w'), sampleClipState(bundle, 'idle', 0, 'w'));
});
