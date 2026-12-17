import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ACTION_LIBRARY,
  ACTION_LIB_VERSION,
  BASE_ID,
  HUMANOID_64_BASE,
  PRESET_ACTION_IDS,
  SLOT_ANCHORS,
  V2ValidationError,
  canonicalHash,
  createHumanoid64WhiteboxBundle,
  hashBytes,
  type ActionExtension,
  type OutlineStyle,
  type PoseRaster,
  type V2Bundle,
} from '@pxs-gen/protocol';
import {
  compileV2Bundle,
  compileV2Character,
} from '../../src/index.ts';

interface MutablePalette {
  ramps: Record<string, string[]>;
  materials?: Record<string, string>;
  slotRamps: Record<string, string>;
  vfxRamps?: Record<string, string>;
  outline: OutlineStyle;
  ink: string;
}

interface MutablePart {
  id: string;
  slot: string;
  raster: { default: PoseRaster; poses?: Record<string, PoseRaster> };
  hidesHair?: boolean;
  noOutline?: boolean;
  attackOnly?: boolean;
  vfxId?: string;
  symbols?: Record<string, string>;
}

interface MutableBundle {
  schemaVersion: string;
  id: string;
  base: string;
  actionLib: string;
  palette: MutablePalette;
  parts: Record<string, MutablePart>;
  vfxParts?: Record<string, MutablePart>;
  equipment: Record<string, string>;
  vfx?: Record<string, string>;
  actionExtensions?: ActionExtension[];
  [key: string]: unknown;
}

const CLOTH = ['#112233', '#445566', '#778899'];

function baseBundle(edit: (bundle: MutableBundle) => void = () => {}): V2Bundle {
  const bundle: MutableBundle = {
    schemaVersion: 'pxs-gen/2.0',
    id: 'hero',
    base: BASE_ID,
    actionLib: ACTION_LIB_VERSION,
    palette: {
      ramps: { cloth: [...CLOTH] },
      slotRamps: {},
      outline: 'classic_ink',
      ink: '#000000',
    },
    parts: {},
    equipment: {},
  };
  edit(bundle);
  return bundle as unknown as V2Bundle;
}

function singleCellAt(slot: string, x: number, y: number, symbol = '1'): PoseRaster {
  const anchor = (SLOT_ANCHORS as Record<string, readonly [number, number]>)[slot];
  const ox = 32 + anchor[0];
  const oy = 50 + anchor[1];
  const colOffset = x - ox;
  const rowOffset = y - oy;
  const ax = Math.max(0, -colOffset);
  const ay = Math.max(0, -rowOffset);
  const col = colOffset + ax;
  const row = rowOffset + ay;
  const width = Math.max(col + 1, ax + 1);
  const height = Math.max(row + 1, ay + 1);
  const grid: string[] = [];
  for (let r = 0; r < height; r += 1) {
    const line = new Array<string>(width).fill('.');
    if (r === row) line[col] = symbol;
    grid.push(line.join(''));
  }
  return { grid, anchor: [ax, ay] };
}

function addPart(
  bundle: MutableBundle,
  slot: string,
  id: string,
  raster: PoseRaster,
  extra: Partial<MutablePart> = {},
  ramp = 'cloth',
): void {
  if (slot === 'vfx') {
    bundle.vfxParts ??= {};
    bundle.vfxParts[id] = {
      id,
      slot: 'vfx',
      raster: { default: raster },
      noOutline: true,
      ...extra,
    };
    if (extra.vfxId) {
      bundle.vfx ??= {};
      bundle.vfx[extra.vfxId] = id;
    }
    return;
  }
  bundle.parts[slot] = { id, slot, raster: { default: raster }, ...extra };
  bundle.palette.slotRamps[slot] = ramp;
}

function equip(bundle: MutableBundle, slot: string, id: string): void {
  bundle.equipment[slot] = id;
}

function extension(overrides: Partial<ActionExtension> = {}): ActionExtension {
  return {
    schemaVersion: 'pxs-action-ext/2.0',
    id: 'custom_ext',
    name: 'Custom Ext',
    loop: false,
    frames: [{ durationMs: 100, layers: {} }],
    ...overrides,
  };
}

function hexToRgba(hex: string): number[] {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
    255,
  ];
}

function pixel(rgba: Uint8ClampedArray, x: number, y: number): number[] {
  const index = (y * 64 + x) * 4;
  return [rgba[index], rgba[index + 1], rgba[index + 2], rgba[index + 3]];
}

test('compileV2Character compiles 64x64 fixed canvas and all 28 presets without pose fields', () => {
  const character = compileV2Character(baseBundle());
  assert.equal(character.canvas, 64);
  assert.equal(character.groundY, 50);
  assert.equal(character.baseId, BASE_ID);
  assert.equal(character.actionLib, ACTION_LIB_VERSION);
  assert.deepEqual(Object.keys(character.frames), [...PRESET_ACTION_IDS]);

  for (const id of PRESET_ACTION_IDS) {
    const action = ACTION_LIBRARY[id];
    const frames = character.frames[id].frames;
    assert.equal(frames.length, action.frames.length, `${id} frame count`);
    frames.forEach((frame, index) => {
      const descriptor = action.frames[index];
      assert.equal(frame.actionId, id);
      assert.equal(frame.frameIndex, index);
      assert.equal(frame.width, 64);
      assert.equal(frame.height, 64);
      assert.equal(frame.durationMs, descriptor.durationMs);
      assert.deepEqual(
        Object.keys(frame).sort(),
        ['actionId', 'durationMs', 'frameIndex', 'height', 'rgba', 'width'],
      );
      assert.ok(frame.rgba instanceof Uint8ClampedArray);
      assert.equal(frame.rgba.length, 64 * 64 * 4);
      for (let offset = 0; offset < frame.rgba.length; offset += 4) {
        assert.ok(frame.rgba[offset + 3] === 0 || frame.rgba[offset + 3] === 255);
      }
    });
  }
  assert.equal(Object.keys(character.frames).length, 28);
});

test('frames entries carry authoritative per-action loop metadata for presets and extensions', () => {
  const input = baseBundle((bundle) => {
    bundle.actionExtensions = [
      extension({ id: 'looping_ext', loop: true }),
      extension({ id: 'oneshot_ext', loop: false }),
    ];
  });
  const character = compileV2Character(input);
  for (const id of PRESET_ACTION_IDS) {
    const entry = character.frames[id];
    assert.deepEqual(Object.keys(entry).sort(), ['frames', 'loop'], `${id} entry shape`);
    assert.equal(entry.loop, ACTION_LIBRARY[id].loop, `${id} preset loop`);
    assert.equal(entry.frames.length, ACTION_LIBRARY[id].frames.length);
    assert.equal(entry.frames[0].actionId, id);
  }
  assert.equal(character.frames.looping_ext.loop, true);
  assert.equal(character.frames.oneshot_ext.loop, false);
});

test('per-layer dx/dy apply independently and bust inherits torso offsets when absent', () => {
  const input = baseBundle((bundle) => {
    bundle.palette.slotRamps.torso = 'cloth';
    bundle.palette.slotRamps.bust = 'cloth';
    bundle.parts.torso = {
      id: 'torso-cell',
      slot: 'torso',
      raster: { default: singleCellAt('torso', 32, 40) },
    };
    bundle.parts.bust = {
      id: 'bust-cell',
      slot: 'bust',
      raster: { default: singleCellAt('bust', 32, 39) },
    };
    bundle.actionExtensions = [
      extension({
        id: 'shift',
        frames: [{ durationMs: 100, layers: { torso: { dx: 2, dy: 1 } } }],
      }),
    ];
  });
  const frame = compileV2Character(input).frames.shift.frames[0];
  assert.deepEqual(pixel(frame.rgba, 34, 41), hexToRgba('#112233'), 'torso uses its own dx/dy');
  assert.deepEqual(pixel(frame.rgba, 34, 40), hexToRgba('#112233'), 'bust inherits torso dx/dy');
});

test('hidden layers remove their parts and suppress explicit pose checks', () => {
  const input = baseBundle((bundle) => {
    bundle.palette.slotRamps.legs = 'cloth';
    bundle.parts.legs = {
      id: 'legs-cell',
      slot: 'legs',
      raster: { default: singleCellAt('legs', 32, 45) },
    };
    bundle.actionExtensions = [
      extension({
        id: 'hidden_legs',
        frames: [{ durationMs: 100, layers: { legs: { hidden: true, variant: 'walk_a' } } }],
      }),
    ];
  });
  const { character } = compileV2Bundle(input);
  assert.deepEqual(pixel(character.frames.hidden_legs.frames[0].rgba, 32, 45), [0, 0, 0, 0]);
  assert.deepEqual(character.poseCoverage.hidden_legs, []);
  assert.equal(
    character.diagnostics.some((entry) => entry.actionId === 'hidden_legs' && entry.code === 'POSE_MISSING'),
    false,
  );
});

test('VFX renders only for a non-empty partOverride', () => {
  const input = baseBundle((bundle) => {
    bundle.actionExtensions = [
      extension({
        id: 'vfx_probe',
        frames: [
          { durationMs: 100, layers: {} },
          { durationMs: 100, layers: { vfx: { partOverride: 'vfx_slash_arc' } } },
        ],
      }),
    ];
  });
  const character = compileV2Character(input);
  const target: [number, number] = [48, 31];
  assert.deepEqual(pixel(character.frames.vfx_probe.frames[0].rgba, ...target), [0, 0, 0, 0]);
  assert.deepEqual(pixel(character.frames.vfx_probe.frames[1].rgba, ...target), hexToRgba('#6f9fb5'));
});

test('attackOnly weapon is omitted for non-attack presets and drawn when the weapon variant is non-default', () => {
  const input = baseBundle((bundle) => {
    addPart(bundle, 'weapon', 'blade', singleCellAt('weapon', 50, 20), { attackOnly: true });
    equip(bundle, 'weapon', 'blade');
    bundle.actionExtensions = [
      extension({
        id: 'weapon_probe',
        frames: [
          { durationMs: 100, layers: {} },
          { durationMs: 100, layers: { weapon: { variant: 'strike' } } },
        ],
      }),
    ];
  });
  const character = compileV2Character(input);
  assert.deepEqual(pixel(character.frames.idle.frames[0].rgba, 50, 20), [0, 0, 0, 0]);
  assert.deepEqual(pixel(character.frames.weapon_probe.frames[0].rgba, 50, 20), [0, 0, 0, 0]);
  assert.deepEqual(pixel(character.frames.weapon_probe.frames[1].rgba, 50, 20), hexToRgba('#112233'));
});

test('helmet hidesHair removes hair before the head pass', () => {
  const input = baseBundle((bundle) => {
    addPart(bundle, 'hair', 'locks', singleCellAt('hair', 40, 36));
    equip(bundle, 'hair', 'locks');
    addPart(bundle, 'helmet', 'helm', singleCellAt('helmet', 50, 20), { hidesHair: true });
    equip(bundle, 'helmet', 'helm');
  });
  const character = compileV2Character(input);
  assert.deepEqual(pixel(character.frames.idle.frames[0].rgba, 40, 36), [0, 0, 0, 0]);
  assert.deepEqual(pixel(character.frames.idle.frames[0].rgba, 50, 20), hexToRgba('#112233'));
});

test('explicit-only pose fallback drives poseCoverage and POSE_MISSING warnings', () => {
  const input = baseBundle((bundle) => {
    bundle.palette.slotRamps.bust = 'cloth';
    bundle.parts.bust = {
      id: 'bust-cell',
      slot: 'bust',
      raster: { default: structuredClone(HUMANOID_64_BASE.bodyParts.bust.raster.default) },
    };
    bundle.actionExtensions = [
      extension({
        id: 'pose_probe',
        frames: [{
          durationMs: 100,
          layers: {
            legs: { variant: 'walk_a' },
            bust: { variant: 'follow' },
          },
        }],
      }),
    ];
  });
  const { character, validation } = compileV2Bundle(input);
  const warnings = validation.issues.filter((issue) => issue.code === 'V2_POSE_MISSING');
  assert.ok(warnings.some((issue) => issue.path === '/parts/bust/raster/poses/follow'));
  assert.equal(
    warnings.some((issue) => issue.path.startsWith('/base/bodyParts/legs/')),
    false,
    'exact walk_a needs no warning',
  );
  const coverage = character.poseCoverage.pose_probe;
  assert.ok(coverage.some((entry) =>
    entry.requested === 'walk_a' && entry.resolved === 'walk_a' && entry.source === 'exact'));
  assert.ok(coverage.some((entry) =>
    entry.requested === 'follow' && entry.resolved === 'default' && entry.source === 'part'));
  assert.ok(character.diagnostics.some((entry) =>
    entry.actionId === 'pose_probe' && entry.code === 'POSE_MISSING' && entry.details.slot === 'bust'));
});

test('facing w mirrors every completed frame and no per-frame flip exists', () => {
  const input = baseBundle((bundle) => {
    bundle.actionExtensions = [
      extension({ id: 'plain', frames: [{ durationMs: 100, layers: {} }] }),
    ];
  });
  const east = compileV2Character(input);
  const west = compileV2Character(input, { facing: 'w' });
  for (const id of Object.keys(east.frames)) {
    east.frames[id].frames.forEach((frame, index) => {
      const mirrored = west.frames[id].frames[index].rgba;
      for (let y = 0; y < 64; y += 1) {
        for (let x = 0; x < 64; x += 1) {
          const a = (y * 64 + x) * 4;
          const b = (y * 64 + (63 - x)) * 4;
          assert.deepEqual(
            [mirrored[a], mirrored[a + 1], mirrored[a + 2], mirrored[a + 3]],
            [frame.rgba[b], frame.rgba[b + 1], frame.rgba[b + 2], frame.rgba[b + 3]],
            `${id}/${index} pixel ${x},${y}`,
          );
        }
      }
    });
  }
});

test('hideEquipment drops equipment and VFX but keeps supplied body overrides', () => {
  const input = baseBundle((bundle) => {
    addPart(bundle, 'cape', 'cape_a', singleCellAt('cape', 50, 30));
    equip(bundle, 'cape', 'cape_a');
    bundle.palette.slotRamps.head = 'cloth';
    bundle.parts.head = {
      id: 'custom-head',
      slot: 'head',
      raster: { default: singleCellAt('head', 50, 20) },
    };
    bundle.actionExtensions = [
      extension({ id: 'plain', frames: [{ durationMs: 100, layers: {} }] }),
      extension({
        id: 'vfx_frame',
        frames: [{ durationMs: 100, layers: { vfx: { partOverride: 'vfx_slash_arc' } } }],
      }),
    ];
  });
  const full = compileV2Character(input);
  const hidden = compileV2Character(input, { hideEquipment: true });
  assert.deepEqual(pixel(full.frames.plain.frames[0].rgba, 50, 30), hexToRgba('#112233'));
  assert.deepEqual(pixel(hidden.frames.plain.frames[0].rgba, 50, 30), [0, 0, 0, 0]);
  assert.deepEqual(pixel(hidden.frames.vfx_frame.frames[0].rgba, 48, 31), [0, 0, 0, 0]);
  assert.deepEqual(pixel(hidden.frames.plain.frames[0].rgba, 50, 20), hexToRgba('#112233'));
});

test('compileV2Character is deterministic and contentHash hashes normalized bundle fields plus options', () => {
  const input = baseBundle((bundle) => {
    addPart(bundle, 'cape', 'cape_a', singleCellAt('cape', 50, 30));
    equip(bundle, 'cape', 'cape_a');
  });
  const first = compileV2Character(input);
  const second = compileV2Character(input);
  assert.equal(first.contentHash, second.contentHash);
  for (const id of PRESET_ACTION_IDS) {
    assert.deepEqual(first.frames[id].frames[0].rgba, second.frames[id].frames[0].rgba);
  }

  const normalized = compileV2Character({
    ...input,
    vfxParts: {},
    vfx: {},
    actionExtensions: [],
  } as V2Bundle);
  assert.equal(normalized.contentHash, first.contentHash);

  const expectedHash = canonicalHash({
    schemaVersion: input.schemaVersion,
    id: input.id,
    base: input.base,
    actionLib: input.actionLib,
    palette: input.palette,
    parts: input.parts,
    vfxParts: {},
    equipment: input.equipment,
    vfx: {},
    actionExtensions: [],
    facing: 'e',
    hideEquipment: false,
  });
  assert.equal(first.contentHash, expectedHash);
  assert.notEqual(compileV2Character(input, { facing: 'w' }).contentHash, first.contentHash);
  assert.notEqual(compileV2Character(input, { hideEquipment: true }).contentHash, first.contentHash);
});

test('compileV2Bundle rejects invalid input with V2ValidationError', () => {
  const invalid = baseBundle((bundle) => {
    bundle.schemaVersion = 'pxs-gen/1.0';
    bundle.rig = {};
  });
  assert.throws(() => compileV2Bundle(invalid), (error: unknown) => {
    assert.ok(error instanceof V2ValidationError);
    assert.ok(error.issues.some((issue) => issue.code === 'V2_SCHEMA_UNSUPPORTED'));
    assert.ok(error.issues.some((issue) => issue.code === 'V2_FIELD_FORBIDDEN' && issue.path === '/rig'));
    return true;
  });
  assert.throws(() => compileV2Character(null as unknown as V2Bundle), V2ValidationError);

  const invalidExtension = baseBundle((bundle) => {
    bundle.actionExtensions = [extension({ id: 'idle' })];
  });
  assert.throws(() => compileV2Bundle(invalidExtension), (error: unknown) => {
    assert.ok(error instanceof V2ValidationError);
    assert.ok(error.issues.some((issue) => issue.code === 'V2_ACTION_DUPLICATE'));
    return true;
  });
});

test('humanoid-64 whitebox compiles all 28 presets with distinct frames and no pose or overflow errors', () => {
  const character = compileV2Character(createHumanoid64WhiteboxBundle());
  for (const id of PRESET_ACTION_IDS) {
    const diagnostics = character.diagnostics.filter((entry) => entry.actionId === id);
    assert.equal(
      diagnostics.filter((entry) => entry.code === 'POSE_MISSING').length,
      0,
      `${id} POSE_MISSING`,
    );
    assert.equal(
      diagnostics.filter((entry) => entry.code === 'EDGE_OVERFLOW').length,
      0,
      `${id} EDGE_OVERFLOW`,
    );
    assert.equal(
      diagnostics.filter((entry) => entry.severity === 'error').length,
      0,
      `${id} error diagnostics`,
    );
    const hashes = new Set(character.frames[id].frames.map((frame) => hashBytes(frame.rgba)));
    assert.ok(hashes.size >= 2, `${id} unique frame hashes ${hashes.size}`);
  }
});

test('frozen base joints and three-tone ramps remain intact', () => {
  assert.deepEqual(HUMANOID_64_BASE.joints.neck, [32, 27]);
  assert.deepEqual(HUMANOID_64_BASE.joints.shoulder_l, [29, 32]);
  assert.deepEqual(HUMANOID_64_BASE.joints.hip_r, [34, 42]);
  assert.deepEqual(HUMANOID_64_BASE.defaultRamps.body_primary, ['#374151', '#6b7280', '#a8b3c1']);
  assert.deepEqual(HUMANOID_64_BASE.defaultRamps.body_skin, ['#9c6b4d', '#d1a07a', '#f2d3b6']);
  assert.equal(Object.isFrozen(HUMANOID_64_BASE.joints), true);
  assert.equal(Object.isFrozen(HUMANOID_64_BASE.defaultRamps), true);
});
