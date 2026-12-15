import test from 'node:test';
import assert from 'node:assert/strict';

import { CANONICAL_COORDINATE_CONTRACT } from '../src/types.ts';
import { SCHEMA_STATUS, SCHEMA_VERSION } from '../src/schema-version.ts';
import { validateBundle } from '../src/validate.ts';
import type { ValidationResult } from '../src/validate.ts';
import {
  BUILTIN_EXTENSION_NAMESPACES,
  registerExtensionValidator,
  validateExtensionNamespace,
  validateExtensions,
  verdictOf,
} from '../src/extensions.ts';
import type { ExtensionValidator } from '../src/extensions.ts';
import { SHARED_BUNDLE } from '../../../fixtures/shared-character.ts';

type Json = Record<string, any>;

function baseBundle(): Json {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: 'test.hero',
    rig: {
      id: 'humanoid.standard',
      referenceHeight: 1,
      facing: { mode: '4dir', canonicalDirection: 'e' },
      sockets: {
        root: { pivot: [0, 0, 0] },
        torso: { parent: 'root', pivot: [0, 0.45, 0] },
        hand: { parent: 'torso', pivot: [0.2, 0.4, 0] },
      },
      slots: {
        body: { socket: 'torso', group: 'body', required: true },
        weapon: { socket: 'hand', group: 'gear', actionOverridePriority: 10 },
      },
    },
    palette: {
      id: 'hero',
      name: 'Hero',
      slots: { armor: { baseColor: [80, 120, 200, 255] } },
    },
    parts: {
      torso: { id: 'torso', name: 'Torso', slot: 'body', representations: {} },
      blade: { id: 'blade', name: 'Blade', slot: 'weapon', representations: {} },
    },
    actions: {
      attack: { id: 'attack', priority: 10, loop: false, tags: ['attack'], clipId: 'attack' },
    },
    clips: {
      attack: { id: 'attack', loop: false, frames: [{ durationMs: 100, sockets: { hand: { pose: 'strike' } } }] },
    },
    equipment: { body: 'torso', weapon: 'blade' },
  };
}

function codes(result: ValidationResult): string[] {
  return result.issues.map((issue) => issue.code);
}

function validate(mutate: (bundle: Json) => void): ValidationResult {
  const bundle = baseBundle();
  mutate(bundle);
  return validateBundle(bundle as never);
}

function assertCode(mutate: (bundle: Json) => void, code: string): void {
  const result = validate(mutate);
  assert.equal(result.ok, false, `expected ${code}, bundle passed`);
  assert.ok(codes(result).includes(code), `expected ${code}, got ${JSON.stringify(codes(result))}`);
}

test('schema version and coordinate contract are frozen stable values', () => {
  assert.equal(SCHEMA_VERSION, 'pxs-gen/1.0');
  assert.equal(SCHEMA_STATUS, 'stable');
  assert.deepEqual({ ...CANONICAL_COORDINATE_CONTRACT }, {
    handedness: 'right',
    up: '+y',
    forward: '+x',
    origin: 'feet',
    unit: 'reference_height',
  });
});

test('a baseColor-only cross-media bundle validates cleanly', () => {
  const result = validateBundle(baseBundle() as never);
  assert.deepEqual(result.issues, []);
  assert.equal(result.ok, true);
});

test('ID_SYNTAX rejects an id outside ID_RE', () => {
  assertCode((bundle) => {
    bundle.parts.Blade2 = { id: 'Blade2', name: 'Blade', slot: 'weapon', representations: {} };
  }, 'ID_SYNTAX');
  assertCode((bundle) => {
    bundle.rig.sockets['bad socket'] = { pivot: [0, 0, 0] };
  }, 'ID_SYNTAX');
});

test('RECORD_KEY_MISMATCH requires record key === asset id', () => {
  assertCode((bundle) => {
    bundle.parts.torso.id = 'torso2';
  }, 'RECORD_KEY_MISMATCH');
  assertCode((bundle) => {
    bundle.clips.attack.id = 'attack2';
  }, 'RECORD_KEY_MISMATCH');
});

test('REF_UNKNOWN rejects dangling socket, slot, part and action references', () => {
  assertCode((bundle) => {
    bundle.rig.slots.weapon.socket = 'missing';
  }, 'REF_UNKNOWN');
  assertCode((bundle) => {
    bundle.clips.attack.frames[0].sockets.ghost = { pose: 'strike' };
  }, 'REF_UNKNOWN');
  assertCode((bundle) => {
    bundle.equipment.weapon = 'ghost';
  }, 'REF_UNKNOWN');
  assertCode((bundle) => {
    bundle.equipment.offhand = 'torso';
  }, 'REF_UNKNOWN');
  assertCode((bundle) => {
    bundle.parts.blade.hidesSlots = ['nope'];
  }, 'REF_UNKNOWN');
  assertCode((bundle) => {
    bundle.actions.attack.clipId = 'ghost';
  }, 'REF_UNKNOWN');
  assertCode((bundle) => {
    bundle.actionMap = { strike: 'ghost' };
  }, 'REF_UNKNOWN');
  assertCode((bundle) => {
    bundle.actionMap = { strike: 42 };
  }, 'REF_UNKNOWN');
  assertCode((bundle) => {
    bundle.actionMap = { strike: '' };
  }, 'REF_UNKNOWN');
  assertCode((bundle) => {
    bundle.parts.blade.actionOverrides = { attack: 'ghost' };
  }, 'REF_UNKNOWN');
  assertCode((bundle) => {
    bundle.parts.blade.actionOverrides = { attack: null };
  }, 'REF_UNKNOWN');
  assertCode((bundle) => {
    bundle.parts.blade.actionOverrides = { attack: '' };
  }, 'REF_UNKNOWN');
  assertCode((bundle) => {
    bundle.actions.attack.combo = {
      windowStartMs: 50,
      windowEndMs: 150,
      branches: [{ inputTag: 'attack', nextActionId: 'ghost' }],
    };
  }, 'REF_UNKNOWN');
  assertCode((bundle) => {
    bundle.parts.torso.slot = 'ghost';
  }, 'REF_UNKNOWN');
});

test('REF_UNKNOWN rejects dangling partOverrides and volume sockets', () => {
  assertCode((bundle) => {
    bundle.clips.attack.frames[0].sockets.hand.partOverride = 'ghost';
  }, 'REF_UNKNOWN');
  assertCode((bundle) => {
    bundle.clips.attack.facingClips = { e: [{ durationMs: 100, sockets: { hand: { partOverride: 'ghost' } } }] };
  }, 'REF_UNKNOWN');
  assertCode((bundle) => {
    bundle.actions.attack.volumes = [
      {
        id: 'hit',
        kind: 'hitbox',
        startMs: 0,
        endMs: 100,
        socket: 'ghost',
        shape: { type: 'box', center: [0, 0, 0], size: [1, 1, 1] },
      },
    ];
  }, 'REF_UNKNOWN');
  const valid = validate((bundle) => {
    bundle.clips.attack.frames[0].sockets.hand.partOverride = 'blade';
    bundle.actions.attack.volumes = [
      { id: 'hit', kind: 'hitbox', startMs: 0, endMs: 100, socket: 'hand', shape: { type: 'sphere', center: [0, 0, 0], radius: 1 } },
    ];
  });
  assert.deepEqual(valid.issues, []);
});

test('clipRules entries require valid shape and clip references', () => {
  const malformed: Array<(bundle: Json) => void> = [
    (bundle) => {
      bundle.actions.attack.clipRules = [null];
    },
    (bundle) => {
      bundle.actions.attack.clipRules = [{ whenFacing: 'e' }];
    },
    (bundle) => {
      bundle.actions.attack.clipRules = [{ clipId: '' }];
    },
    (bundle) => {
      bundle.actions.attack.clipRules = [{ clipId: 42 }];
    },
    (bundle) => {
      bundle.actions.attack.clipRules = [{ clipId: 'attack', whenPartTags: 'attack' }];
    },
    (bundle) => {
      bundle.actions.attack.clipRules = [{ clipId: 'attack', whenPartTags: [1] }];
    },
    (bundle) => {
      bundle.actions.attack.clipRules = [{ clipId: 'attack', whenFacing: 'up' }];
    },
  ];
  for (const mutate of malformed) {
    const result = validate(mutate);
    assert.equal(result.ok, false);
    assert.ok(codes(result).includes('CLIP_RULE_SHAPE'), `expected CLIP_RULE_SHAPE, got ${JSON.stringify(codes(result))}`);
  }
  assertCode((bundle) => {
    bundle.actions.attack.clipRules = [{ whenPartTags: ['attack'], whenFacing: 'e', clipId: 'ghost' }];
  }, 'REF_UNKNOWN');
  const valid = validate((bundle) => {
    bundle.actions.attack.clipRules = [{ whenPartTags: ['attack'], whenFacing: 'e', clipId: 'attack' }];
  });
  assert.deepEqual(valid.issues, []);
});

test('core collections reject arrays and actionMap must be a plain object', () => {
  for (const path of ['rig.sockets', 'rig.slots', 'palette.slots', 'parts', 'actions', 'clips', 'equipment', 'actionMap']) {
    const result = validate((bundle) => {
      const segments = path.split('.');
      let target = bundle;
      for (const segment of segments.slice(0, -1)) target = target[segment];
      target[segments[segments.length - 1]] = [];
    });
    assert.equal(result.ok, false, `${path} as an array is an error`);
    assert.ok(
      result.issues.some(
        (issue) => issue.code === 'CONTAINER_SHAPE' && issue.path === path && issue.severity === 'error',
      ),
      `${path} array reports CONTAINER_SHAPE at ${path}`,
    );
  }
});

test('required bundle containers must be plain objects', () => {
  for (const field of ['rig', 'palette', 'parts', 'actions', 'clips', 'equipment']) {
    const missing = validate((bundle) => {
      delete bundle[field];
    });
    assert.equal(missing.ok, false, `missing ${field} is an error`);
    assert.ok(
      missing.issues.some(
        (issue) => issue.code === 'CONTAINER_SHAPE' && issue.path === field && issue.severity === 'error',
      ),
      `missing ${field} reports CONTAINER_SHAPE at ${field}`,
    );
    const arrayValue = validate((bundle) => {
      bundle[field] = [];
    });
    assert.equal(arrayValue.ok, false, `${field} array is an error`);
  }
  for (const path of ['rig.sockets', 'rig.slots', 'palette.slots']) {
    const result = validate((bundle) => {
      const [parent, child] = path.split('.');
      delete bundle[parent][child];
    });
    assert.equal(result.ok, false, `missing ${path} is an error`);
    assert.ok(
      result.issues.some(
        (issue) => issue.code === 'CONTAINER_SHAPE' && issue.path === path && issue.severity === 'error',
      ),
      `missing ${path} reports CONTAINER_SHAPE at ${path}`,
    );
  }
});

test('SOCKET_SHAPE rejects malformed socket pivots', () => {
  assertCode((bundle) => {
    bundle.rig.sockets.root = {};
  }, 'SOCKET_SHAPE');
  assertCode((bundle) => {
    bundle.rig.sockets.root.pivot = [0, 0];
  }, 'SOCKET_SHAPE');
  assertCode((bundle) => {
    bundle.rig.sockets.root.pivot = [0, Number.NaN, 0];
  }, 'SOCKET_SHAPE');
  const valid = validate((bundle) => {
    bundle.rig.sockets.root.pivot = [0, 0, 0];
  });
  assert.deepEqual(valid.issues, []);
});

test('socket parents must be declared and acyclic', () => {
  assertCode((bundle) => {
    bundle.rig.sockets.hand.parent = 'ghost';
  }, 'REF_UNKNOWN');
  const cyclic = validate((bundle) => {
    bundle.rig.sockets.root.parent = 'hand';
  });
  assert.equal(cyclic.ok, false);
  assert.ok(codes(cyclic).includes('SOCKET_CYCLE'), `expected SOCKET_CYCLE, got ${JSON.stringify(codes(cyclic))}`);
});

test('equipment value must match the part slot', () => {
  assertCode((bundle) => {
    bundle.equipment.weapon = 'torso';
  }, 'REF_UNKNOWN');
});

test('MATERIAL_SHAPE rejects malformed palette and override baseColor values', () => {
  assertCode((bundle) => {
    bundle.palette.slots.armor = null;
  }, 'MATERIAL_SHAPE');
  assertCode((bundle) => {
    delete bundle.palette.slots.armor.baseColor;
  }, 'MATERIAL_SHAPE');
  assertCode((bundle) => {
    bundle.palette.slots.armor.baseColor = 'red';
  }, 'MATERIAL_SHAPE');
  assertCode((bundle) => {
    bundle.palette.slots.armor.baseColor = [Number.NaN, 0, 0, 255];
  }, 'MATERIAL_SHAPE');
  assertCode((bundle) => {
    bundle.parts.torso.slotColorOverrides = { special: { baseColor: [0, 0, 0, Number.POSITIVE_INFINITY] } };
  }, 'MATERIAL_SHAPE');
  const valid = validate((bundle) => {
    bundle.parts.torso.slotColorOverrides = { special: { baseColor: [1, 2, 3, 255] } };
  });
  assert.deepEqual(valid.issues, []);
});

test('REF_MATERIAL rejects symbols and voxels naming an unknown material slot', () => {
  assertCode((bundle) => {
    bundle.parts.torso.representations['pxs-2d'] = {
      anchor: [0, 0],
      grid: ['a'],
      symbols: { a: { kind: 'color', slot: 'ghost' } },
    };
  }, 'REF_MATERIAL');
  assertCode((bundle) => {
    bundle.parts.torso.representations['vox-3d'] = {
      pivot: [0, 0, 0],
      voxelSize: 0.1,
      voxels: [[0, 0, 0, 'ghost']],
    };
  }, 'REF_MATERIAL');
  const local = validate((bundle) => {
    bundle.parts.torso.slotColorOverrides = { special: { baseColor: [1, 2, 3, 255] } };
    bundle.parts.torso.representations['pxs-2d'] = {
      anchor: [0, 0],
      grid: ['a'],
      symbols: { a: { kind: 'color', slot: 'special' } },
    };
  });
  assert.deepEqual(local.issues, []);
});

test('REF_FACING rejects directions the rig facing mode does not admit', () => {
  assertCode((bundle) => {
    bundle.rig.facing.mode = '2dir';
    bundle.clips.attack.facingClips = { s: [{ durationMs: 100, sockets: {} }] };
  }, 'REF_FACING');
  assertCode((bundle) => {
    bundle.rig.facing.mode = '2dir';
    bundle.actions.attack.clipRules = [{ whenFacing: 'n', clipId: 'attack' }];
  }, 'REF_FACING');
  const admitted = validate((bundle) => {
    bundle.rig.facing.mode = '2dir';
    bundle.clips.attack.facingClips = { w: [{ durationMs: 100, sockets: {} }] };
  });
  assert.deepEqual(admitted.issues, []);
});

test('SLOT_REQUIRED rejects a missing required slot in equipment', () => {
  assertCode((bundle) => {
    delete bundle.equipment.body;
  }, 'SLOT_REQUIRED');
});

test('ROUTE_AMBIGUOUS_OVERRIDE rejects equal-priority overrides of one logical action', () => {
  assertCode((bundle) => {
    bundle.rig.slots.body.actionOverridePriority = 0;
    bundle.rig.slots.weapon.actionOverridePriority = 0;
    bundle.parts.torso.actionOverrides = { attack: 'attack' };
    bundle.parts.blade.actionOverrides = { attack: 'attack' };
  }, 'ROUTE_AMBIGUOUS_OVERRIDE');
  const distinct = validate((bundle) => {
    bundle.rig.slots.body.actionOverridePriority = 1;
    bundle.rig.slots.weapon.actionOverridePriority = 0;
    bundle.parts.torso.actionOverrides = { attack: 'attack' };
    bundle.parts.blade.actionOverrides = { attack: 'attack' };
  });
  assert.deepEqual(distinct.issues, []);
});

test('container shape checks reject malformed clip rules, facing clips, grids and variants', () => {
  const cases: Array<[string, (bundle: Json) => void]> = [
    ['CLIP_RULE_SHAPE', (bundle) => { bundle.actions.attack.clipRules = {}; }],
    ['CLIP_SHAPE', (bundle) => { bundle.clips.attack.facingClips = []; }],
    ['GRID_RECT', (bundle) => { bundle.parts.torso.representations['pxs-2d'] = { grid: 'AA' }; }],
    ['GRID_RECT', (bundle) => { bundle.parts.torso.representations['pxs-2d'] = { grid: ['AA'], variants: [] }; }],
    ['GRID_RECT', (bundle) => { bundle.parts.torso.representations['pxs-2d'] = { grid: ['AA'], variants: { strike: [] } }; }],
  ];
  for (const [code, mutate] of cases) {
    assertCode(mutate, code);
  }
});

test('GRID_RECT rejects ragged grids and ragged variants', () => {
  assertCode((bundle) => {
    bundle.parts.torso.representations['pxs-2d'] = { anchor: [0, 0], grid: ['aa', 'a'] };
  }, 'GRID_RECT');
  assertCode((bundle) => {
    bundle.parts.torso.representations['pxs-2d'] = { anchor: [0, 0], grid: ['AA', 42] };
  }, 'GRID_RECT');
  assertCode((bundle) => {
    bundle.parts.torso.representations['pxs-2d'] = {
      anchor: [0, 0],
      grid: ['aa', 'aa'],
      variants: { strike: { grid: ['aaa', 'aa'] } },
    };
  }, 'GRID_RECT');
  const even = validate((bundle) => {
    bundle.parts.torso.representations['pxs-2d'] = {
      anchor: [0, 0],
      grid: ['aa', 'aa'],
      variants: { strike: { grid: ['a', 'a'] } },
    };
  });
  assert.deepEqual(even.issues, []);
});

test('KEY_UNKNOWN rejects cross-member interrupt fields', () => {
  assertCode((bundle) => {
    bundle.actions.attack.canInterrupt = { afterMs: 10 };
  }, 'KEY_UNKNOWN');
  assertCode((bundle) => {
    bundle.actions.attack.interruptibleBy = { targetTags: ['attack'] };
  }, 'KEY_UNKNOWN');
  const distinct = validate((bundle) => {
    bundle.actions.attack.canInterrupt = { targetTags: ['attack'], lowerPriorityOnly: true };
    bundle.actions.attack.interruptibleBy = { afterMs: 10, tags: ['attack'], higherPriorityOnly: true };
  });
  assert.deepEqual(distinct.issues, []);
});

test('clip and action shape checks reject missing frames and clip ids', () => {
  assertCode((bundle) => {
    delete bundle.clips.attack.frames;
  }, 'CLIP_SHAPE');
  assertCode((bundle) => {
    bundle.clips.attack.frames = [];
  }, 'CLIP_SHAPE');
  assertCode((bundle) => {
    bundle.clips.attack.facingClips = { e: [] };
  }, 'CLIP_SHAPE');
  assertCode((bundle) => {
    delete bundle.actions.attack.clipId;
  }, 'CLIP_SHAPE');
  assertCode((bundle) => {
    bundle.actions.attack.clipId = 42;
  }, 'CLIP_SHAPE');
});

test('prototype-chain names are not accepted as references', () => {
  assertCode((bundle) => {
    bundle.actions.attack.clipId = 'constructor';
  }, 'REF_UNKNOWN');
  assertCode((bundle) => {
    bundle.rig.slots.body.socket = 'constructor';
  }, 'REF_UNKNOWN');
  assertCode((bundle) => {
    bundle.parts.torso.slot = 'constructor';
  }, 'REF_UNKNOWN');
  assertCode((bundle) => {
    bundle.equipment.body = 'toString';
  }, 'REF_UNKNOWN');
});

test('ANCHOR_SHAPE and projection shapes require finite integer pixels', () => {
  assertCode((bundle) => {
    bundle.parts.torso.representations['pxs-2d'] = { anchor: [0.5, 0], grid: ['a'] };
  }, 'ANCHOR_SHAPE');
  assertCode((bundle) => {
    bundle.parts.torso.representations['pxs-2d'] = { anchor: [0, 0], grid: ['a'], variants: { strike: { anchor: [0, 0.5], grid: ['a'] } } };
  }, 'ANCHOR_SHAPE');
  assert.ok(
    validateExtensions(
      {
        id: 'rig',
        extensions: {
          'pxs.rig2d': {
            defaultProjection: { cellWidth: 64, cellHeight: 64, groundY: 12.5, pixelsPerUnit: 64 },
            batches: [],
          },
        },
      },
      'rig',
    ).length > 0,
  );
  assert.ok(
    validateExtensions(
      {
        id: 'rig',
        extensions: {
          'pxs.rig2d': {
            defaultProjection: { cellWidth: 64, cellHeight: 64, groundY: Number.POSITIVE_INFINITY, pixelsPerUnit: 64 },
            batches: [],
          },
        },
      },
      'rig',
    ).length > 0,
  );
  for (const projection of [
    { cellWidth: 0, cellHeight: 64, groundY: 12, pixelsPerUnit: 64 },
    { cellWidth: 64, cellHeight: 0, groundY: 12, pixelsPerUnit: 64 },
    { cellWidth: -16, cellHeight: 64, groundY: 12, pixelsPerUnit: 64 },
    { cellWidth: 64, cellHeight: 64, groundY: 12, pixelsPerUnit: 0 },
    { cellWidth: 64, cellHeight: 64, groundY: 12, pixelsPerUnit: -8 },
  ]) {
    assert.ok(
      validateExtensions(
        { id: 'rig', extensions: { 'pxs.rig2d': { defaultProjection: projection, batches: [] } } },
        'rig',
      ).length > 0,
      `projection ${JSON.stringify(projection)} is rejected`,
    );
  }
});

test('KEYFRAME_SHAPE rejects malformed keyframes', () => {
  assertCode((bundle) => {
    bundle.clips.attack.frames = [null];
  }, 'KEYFRAME_SHAPE');
  assertCode((bundle) => {
    bundle.clips.attack.frames = [{ sockets: {} }];
  }, 'KEYFRAME_SHAPE');
  assertCode((bundle) => {
    bundle.clips.attack.frames = [{ durationMs: 100 }];
  }, 'KEYFRAME_SHAPE');
  assertCode((bundle) => {
    bundle.clips.attack.frames = [{ durationMs: 100, sockets: { hand: null } }];
  }, 'KEYFRAME_SHAPE');
  for (const durationMs of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
    const result = validate((bundle) => {
      bundle.clips.attack.frames = [{ durationMs, sockets: {} }];
    });
    assert.equal(result.ok, false, `durationMs ${String(durationMs)} is rejected`);
    assert.ok(codes(result).includes('KEYFRAME_SHAPE'));
  }
  const positive = validate((bundle) => {
    bundle.clips.attack.frames = [{ durationMs: 1, sockets: {} }];
  });
  assert.deepEqual(positive.issues, []);
});

test('KEYFRAME_SHAPE rejects malformed socket transform channels', () => {
  const malformed: Array<(bundle: Json) => void> = [
    (bundle) => {
      bundle.clips.attack.frames[0].sockets.hand.translate = [0, Number.NaN, 0];
    },
    (bundle) => {
      bundle.clips.attack.frames[0].sockets.hand.rotate = [0, 0];
    },
    (bundle) => {
      bundle.clips.attack.frames[0].sockets.hand.scale = [1, '1', 1];
    },
    (bundle) => {
      bundle.clips.attack.frames[0].sockets.hand.pose = 42;
    },
    (bundle) => {
      bundle.clips.attack.frames[0].sockets.hand.partOverride = 42;
    },
    (bundle) => {
      bundle.clips.attack.frames[0].sockets.hand.hidden = 'yes';
    },
  ];
  for (const mutate of malformed) {
    const result = validate(mutate);
    assert.equal(result.ok, false);
    assert.ok(
      codes(result).includes('KEYFRAME_SHAPE') || codes(result).includes('EASING_UNSUPPORTED'),
      `expected a transform shape error, got ${JSON.stringify(codes(result))}`,
    );
  }
  const valid = validate((bundle) => {
    bundle.clips.attack.frames[0].sockets.hand = {
      translate: [1, 2, 3],
      rotate: [0, 0.5, 0],
      scale: [1, 1, 1],
      pose: 'strike',
      partOverride: null,
      hidden: false,
      easing: 'step',
    };
  });
  assert.deepEqual(valid.issues, []);
});

test('VISIBILITY_SHAPE rejects malformed visibility predicates', () => {
  assertCode((bundle) => {
    bundle.parts.torso.visibility = [];
  }, 'VISIBILITY_SHAPE');
  assertCode((bundle) => {
    bundle.parts.torso.visibility = { whenActionTags: 'attack' };
  }, 'VISIBILITY_SHAPE');
  assertCode((bundle) => {
    bundle.parts.torso.visibility = { poseIn: [1] };
  }, 'VISIBILITY_SHAPE');
  assertCode((bundle) => {
    bundle.parts.torso.visibility = { poseNotIn: 'strike' };
  }, 'VISIBILITY_SHAPE');
  assertCode((bundle) => {
    bundle.parts.torso.visibility = { hideWhenEquipmentHidden: 'yes' };
  }, 'VISIBILITY_SHAPE');
  const valid = validate((bundle) => {
    bundle.parts.torso.visibility = {
      whenActionTags: ['attack'],
      poseIn: ['strike'],
      poseNotIn: ['default'],
      hideWhenEquipmentHidden: true,
    };
  });
  assert.deepEqual(valid.issues, []);
});

test('KEY_UNKNOWN rejects backend keys on core objects', () => {
  assertCode((bundle) => {
    bundle.rig.anchor = [0, 0];
  }, 'KEY_UNKNOWN');
  assertCode((bundle) => {
    bundle.parts.blade.grid = ['a'];
  }, 'KEY_UNKNOWN');
  assertCode((bundle) => {
    bundle.rig.slots.weapon.cellWidth = 64;
  }, 'KEY_UNKNOWN');
  assertCode((bundle) => {
    bundle.clips.attack.frames[0].sockets.hand.mirror2D = true;
  }, 'KEY_UNKNOWN');
  const extended = validate((bundle) => {
    bundle.rig.extensions = { 'pxs.rig2d': { defaultProjection: { cellWidth: 64, cellHeight: 64, groundY: 50, pixelsPerUnit: 64 }, batches: [] } };
  });
  assert.deepEqual(extended.issues, []);
});

test('EASING_UNSUPPORTED rejects everything but step', () => {
  assertCode((bundle) => {
    bundle.clips.attack.frames[0].sockets.hand.easing = 'linear';
  }, 'EASING_UNSUPPORTED');
  const step = validate((bundle) => {
    bundle.clips.attack.frames[0].sockets.hand.easing = 'step';
  });
  assert.deepEqual(step.issues, []);
});

test('SCHEMA_VERSION rejects a foreign schema version', () => {
  assertCode((bundle) => {
    bundle.schemaVersion = 'pxs-gen/2.0';
  }, 'SCHEMA_VERSION');
});

test('built-in extension namespaces are the five signed namespaces', () => {
  assert.deepEqual([...BUILTIN_EXTENSION_NAMESPACES], [
    'pxs.shading2d',
    'pxs.rig2d',
    'pxs.pbr',
    'pxs.rig3d',
    'pxs.matter',
  ]);
});

test('unknown extension namespaces are a lenient warning and a strict error', () => {
  const host = { id: 'hero', extensions: { 'pxs.custom': { anything: 1 } } };
  const lenient = validateExtensions(host, 'palette', 'lenient');
  assert.equal(lenient.length, 1);
  assert.equal(lenient[0]!.severity, 'warning');
  const strict = validateExtensions(host, 'palette', 'strict');
  assert.equal(strict.length, 1);
  assert.equal(strict[0]!.severity, 'error');
  assert.equal(verdictOf('pxs.custom'), 'unknown_preserved');
});

test('validateBundle does not report extension namespaces', () => {
  const result = validate((bundle) => {
    bundle.palette.extensions = { 'pxs.custom': { anything: 1 } };
  });
  assert.deepEqual(result.issues, []);
});

test('duplicate and malformed extension namespaces throw', () => {
  registerExtensionValidator('pxs.test.once', () => []);
  assert.equal(verdictOf('pxs.test.once'), 'valid_registered');
  assert.throws(() => registerExtensionValidator('pxs.test.once', () => []), /duplicate/);
  assert.throws(() => registerExtensionValidator('Bad Namespace', () => []), /namespace/);
  assert.equal(verdictOf('pxs.matter'), 'valid_builtin');
});

test('registered validator receives host context and its issues', () => {
  registerExtensionValidator('pxs.test.ctx', (payload, ctx) =>
    ctx.host === 'part' && ctx.hostId === 'blade' && payload === 'ok'
      ? []
      : [{ code: 'EXT_SHAPE', severity: 'error', path: ctx.namespace, message: 'bad' }],
  );
  const host = { id: 'blade', extensions: { 'pxs.test.ctx': 'ok' } };
  assert.deepEqual(validateExtensions(host, 'part'), []);
  assert.equal(validateExtensions({ id: 'blade', extensions: { 'pxs.test.ctx': 'no' } }, 'part').length, 1);
});

test('pxs.matter accepts any JSON value', () => {
  for (const payload of [{ bySlot: { wood: 'oak_wood' } }, 42, 'opaque', [1, 2], null, true]) {
    const issues = validateExtensions({ id: 'part', extensions: { 'pxs.matter': payload } }, 'part');
    assert.deepEqual(issues, []);
  }
});

test('extension RGBA validators reject non-finite components', () => {
  assert.ok(
    validateExtensions(
      { id: 'palette', extensions: { 'pxs.shading2d': { ink: [Number.NaN, 0, 0, 255] } } },
      'palette',
    ).some((issue) => issue.code === 'EXT_SHAPE'),
  );
  assert.ok(
    validateExtensions(
      { id: 'palette', extensions: { 'pxs.shading2d': { ink: [0, Number.POSITIVE_INFINITY, 0, 255] } } },
      'palette',
    ).some((issue) => issue.code === 'EXT_SHAPE'),
  );
  assert.ok(
    validateExtensions(
      {
        id: 'palette',
        extensions: {
          'pxs.shading2d': {
            slotRamps: {
              armor: {
                dark: [0, 0, 0, Number.NaN],
                mid: [0, 0, 0, 255],
                light: [0, 0, 0, 255],
              },
            },
          },
        },
      },
      'palette',
    ).some((issue) => issue.code === 'EXT_SHAPE'),
  );
});

test('built-in shape validators reject malformed payloads', () => {
  assert.ok(validateExtensions({ id: 'rig', extensions: { 'pxs.rig2d': { batches: [] } } }, 'rig').length > 0);
  assert.ok(
    validateExtensions(
      { id: 'rig', extensions: { 'pxs.rig2d': { defaultProjection: { cellWidth: 64, cellHeight: 64, groundY: 50, pixelsPerUnit: 64 }, batches: [], facingMirrors: [] } } },
      'rig',
    ).length > 0,
  );
  assert.ok(
    validateExtensions(
      {
        id: 'rig',
        extensions: {
          'pxs.rig2d': {
            defaultProjection: { cellWidth: 64, cellHeight: 64, groundY: 50, pixelsPerUnit: 64 },
            batches: [{ id: 'body', slots: ['body'], clipRule: { targetSlot: 'legs', edge: ['top'] } }],
          },
        },
      },
      'rig',
    ).length > 0,
  );
  assert.ok(
    validateExtensions({ id: 'palette', extensions: { 'pxs.shading2d': { slotRamps: 'oops' } } }, 'palette').length > 0,
  );
  assert.ok(
    validateExtensions(
      { id: 'palette', extensions: { 'pxs.shading2d': { defaultOutlineStyle: ['classic_ink'] } } },
      'palette',
    ).length > 0,
  );
  assert.ok(
    validateExtensions({ id: 'palette', extensions: { 'pxs.pbr': { defaultShading: ['pbr'] } } }, 'palette').length > 0,
  );
  for (const slotParams of [
    'bad',
    { armor: 'bad' },
    { armor: { roughness: Number.NaN } },
    { armor: { roughness: '0.5' } },
    { armor: { metallic: Number.POSITIVE_INFINITY } },
    { armor: { emissive: [0, 0, 0] } },
    { armor: { emissive: 'bad' } },
  ]) {
    const issues = validateExtensions(
      { id: 'palette', extensions: { 'pxs.pbr': { slotParams } } },
      'palette',
    );
    assert.ok(
      issues.some((issue) => issue.code === 'EXT_SHAPE'),
      `expected EXT_SHAPE for slotParams ${JSON.stringify(slotParams)}`,
    );
  }
  assert.deepEqual(
    validateExtensions(
      {
        id: 'palette',
        extensions: {
          'pxs.pbr': { slotParams: { armor: { roughness: 0.5, metallic: 0.1, emissive: [10, 20, 30, 0] }, skin: {} } },
        },
      },
      'palette',
    ),
    [],
  );
  assert.ok(
    validateExtensions(
      { id: 'palette', extensions: { 'pxs.shading2d': { defaultOutlineStyle: 'glow' } } },
      'palette',
    ).length > 0,
  );
  assert.deepEqual(
    validateExtensions(
      {
        id: 'rig',
        extensions: {
          'pxs.rig2d': {
            defaultProjection: { cellWidth: 64, cellHeight: 64, groundY: 50, pixelsPerUnit: 64 },
            batches: [{ id: 'body', slots: ['body'], clipRule: { targetSlot: 'legs', edge: 'top' } }],
          },
        },
      },
      'rig',
    ),
    [],
  );
  assert.deepEqual(
    validateExtensions(
      {
        id: 'rig',
        extensions: {
          'pxs.rig2d': {
            defaultProjection: { cellWidth: 64, cellHeight: 64, groundY: 50, pixelsPerUnit: 0.5 },
            batches: [],
          },
        },
      },
      'rig',
    ),
    [],
  );
  const projection = { cellWidth: 64, cellHeight: 64, groundY: 50, pixelsPerUnit: 64 };
  const malformedBatches: Json[] = [
    [{ id: 'body', slots: ['body'], outlinePolicy: 'glow' }],
    [{ id: 'body', slots: ['body'], squareBottomCorners: 'yes' }],
    [{ id: 'body', slots: [1] }],
    [{ id: '', slots: ['body'] }],
    [{ id: 'body', slots: ['body'], clipRule: { targetSlot: 'legs', edge: 'left' } }],
    [{ id: 'body', slots: ['body'], clipRule: { targetSlot: 'legs', edge: 'top', disableWhenTargetOverridden: 'no' } }],
  ];
  for (const batches of malformedBatches) {
    assert.ok(
      validateExtensions(
        { id: 'rig', extensions: { 'pxs.rig2d': { defaultProjection: projection, batches } } },
        'rig',
      ).length > 0,
      `batch ${JSON.stringify(batches)} is rejected`,
    );
  }
});

test('pxs.matter default validator is opaque passthrough for non-objects', () => {
  const validation = validateExtensionNamespace(
    { id: 'part', extensions: { 'pxs.matter': 42 } },
    'part',
    'pxs.matter',
  );
  assert.deepEqual(validation, { issues: [], valid: true });
});

test('replace option swaps the pxs.matter validator and keeps verdictOf and validateBundle unchanged', () => {
  const synthetic: ExtensionValidator = (payload) =>
    payload && typeof payload === 'object'
      ? []
      : [{ code: 'EXT_SHAPE', severity: 'error', path: 'pxs.matter', message: 'synthetic' }];
  const host = { id: 'part', extensions: { 'pxs.matter': 'not-an-object' } };
  assert.deepEqual(validateExtensionNamespace(host, 'part', 'pxs.matter').issues, []);
  const bundleBefore = validateBundle(SHARED_BUNDLE);

  registerExtensionValidator('pxs.matter', synthetic, { replace: true });
  const replaced = validateExtensionNamespace(host, 'part', 'pxs.matter');
  assert.deepEqual(replaced.issues, [
    { code: 'EXT_SHAPE', severity: 'error', path: 'pxs.matter', message: 'synthetic' },
  ]);
  assert.equal(replaced.valid, false);
  assert.equal(validateExtensions(host, 'part').length, 1);
  assert.equal(verdictOf('pxs.matter'), 'valid_builtin');
  assert.deepEqual(validateBundle(SHARED_BUNDLE), bundleBefore);

  const replacedAgain: ExtensionValidator = () => [];
  registerExtensionValidator('pxs.matter', replacedAgain, { replace: true });
  assert.deepEqual(validateExtensionNamespace(host, 'part', 'pxs.matter'), { issues: [], valid: true });
  assert.equal(verdictOf('pxs.matter'), 'valid_builtin');
});

test('registerExtensionValidator without replace still rejects duplicates', () => {
  registerExtensionValidator('pxs.test-synthetic', () => []);
  assert.throws(
    () => registerExtensionValidator('pxs.test-synthetic', () => []),
    { message: 'duplicate extension validator for namespace "pxs.test-synthetic"' },
  );
  assert.throws(
    () => registerExtensionValidator('pxs.test-synthetic', () => [], { replace: false }),
    { message: 'duplicate extension validator for namespace "pxs.test-synthetic"' },
  );
});

test('replace option registers an unknown namespace and still enforces ID_RE', () => {
  registerExtensionValidator('pxs.test-synthetic-replace', () => [], { replace: true });
  assert.equal(verdictOf('pxs.test-synthetic-replace'), 'valid_registered');
  assert.throws(
    () => registerExtensionValidator('Bad Namespace', () => [], { replace: true }),
    /does not match/,
  );
});
