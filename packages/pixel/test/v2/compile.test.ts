import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ACTION_LIBRARY,
  ACTION_LIB_VERSION,
  BASE_ID,
  CANVAS_SIZE,
  GROUND_Y,
  HUMANOID_64_BASE,
  POSE_VARIANTS,
  PRESET_ACTION_IDS,
  SLOT_ANCHORS,
  V2ValidationError,
  canonicalHash,
  type ActionExtension,
  type ActionFrame,
  type OutlineStyle,
  type PoseRaster,
  type V2Bundle,
  type V2ValidationResult,
} from '@pxs-gen/protocol';
import {
  compileV2Bundle,
  compileV2Character,
} from '../../src/index.ts';

interface MutablePalette {
  ramps: Record<string, string[]>;
  slotRamps: Record<string, string>;
  vfxRamps?: Record<string, string>;
  outline: OutlineStyle;
  ink: string;
}

interface MutablePart {
  id: string;
  slot: string;
  raster: { default: PoseRaster; poses?: Record<string, PoseRaster> };
  hidesSlots?: string[];
  attackOnly?: boolean;
  vfxId?: string;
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
  return bundle as unknown as V2Bundle; // test builder constructs unvalidated JSON fixtures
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
  extra: Partial<Pick<MutablePart, 'hidesSlots' | 'attackOnly' | 'vfxId'>> = {},
  ramp = 'cloth',
): void {
  if (slot === 'vfx') {
    bundle.vfxParts ??= {};
    bundle.vfxParts[id] = { id, slot: 'vfx', raster: { default: raster }, ...extra };
    if (extra.vfxId) {
      bundle.palette.vfxRamps ??= {};
      bundle.palette.vfxRamps[extra.vfxId] = ramp;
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
    frames: [{ pose: 'default', durationMs: 100 }],
    ...overrides,
  };
}

function alphaAt(rgba: Uint8ClampedArray, x: number, y: number): number {
  return rgba[(y * 64 + x) * 4 + 3];
}

function hexToRgba(hex: string): number[] {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
    255,
  ];
}

test('compileV2Character compiles 64x64 fixed canvas, groundY and all 28 presets eagerly in order', () => {
  const character = compileV2Character(baseBundle());
  assert.equal(CANVAS_SIZE, 64);
  assert.equal(GROUND_Y, 50);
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
      assert.equal(frame.requestedPose, descriptor.pose);
      assert.ok((POSE_VARIANTS as readonly string[]).includes(frame.resolvedPose));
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
    assert.equal(entry.loop, ACTION_LIBRARY[id].loop, `${id} preset loop from ACTION_LIBRARY`);
    assert.equal(entry.frames.length, ACTION_LIBRARY[id].frames.length);
    assert.equal(entry.frames[0].actionId, id);
  }
  assert.deepEqual(Object.keys(character.frames.looping_ext).sort(), ['frames', 'loop']);
  assert.equal(character.frames.looping_ext.loop, true, 'extension loop:true preserved');
  assert.equal(character.frames.looping_ext.frames[0].actionId, 'looping_ext');
  assert.equal(character.frames.oneshot_ext.loop, false, 'extension loop:false preserved');
  assert.equal(character.frames.oneshot_ext.frames[0].actionId, 'oneshot_ext');
});

test('all 28 presets apply their exact per-frame dx/dy offsets to the fixed base silhouette', () => {
  const character = compileV2Character(baseBundle());
  const base = character.frames.idle.frames[0].rgba;
  for (const id of PRESET_ACTION_IDS) {
    ACTION_LIBRARY[id].frames.forEach((descriptor, index) => {
      const dx = descriptor.dx ?? 0;
      const dy = descriptor.dy ?? 0;
      const expected = new Uint8ClampedArray(64 * 64 * 4);
      for (let y = 25; y <= 50; y += 1) {
        for (let x = 25; x <= 38; x += 1) {
          const from = (y * 64 + x) * 4;
          if (base[from + 3] === 0) continue;
          const toX = x + dx;
          const toY = y + dy;
          if (toX < 0 || toY < 0 || toX >= 64 || toY >= 64) continue;
          const to = (toY * 64 + toX) * 4;
          expected[to] = base[from];
          expected[to + 1] = base[from + 1];
          expected[to + 2] = base[from + 2];
          expected[to + 3] = base[from + 3];
        }
      }
      assert.deepEqual(character.frames[id].frames[index].rgba, expected, `${id}/${index} offset ${dx},${dy}`);
    });
  }
});

test('compileV2Character is deterministic and contentHash hashes normalized canonical bundle fields plus options', () => {
  const input = baseBundle((bundle) => {
    addPart(bundle, 'cape', 'cape_a', singleCellAt('cape', 38, 38));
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

  const reversed = canonicalHash({
    hideEquipment: false,
    facing: 'e',
    actionExtensions: [],
    vfx: {},
    equipment: input.equipment,
    vfxParts: {},
    parts: input.parts,
    palette: input.palette,
    actionLib: input.actionLib,
    base: input.base,
    id: input.id,
    schemaVersion: input.schemaVersion,
  });
  assert.equal(first.contentHash, reversed, 'canonical hash ignores key order');

  assert.notEqual(compileV2Character(input, { facing: 'w' }).contentHash, first.contentHash);
  assert.notEqual(compileV2Character(input, { hideEquipment: true }).contentHash, first.contentHash);
  assert.equal(
    compileV2Character(input, { facing: 'e', hideEquipment: false }).contentHash,
    first.contentHash,
  );
});

test('compilation does not mutate or share mutable input state across calls', () => {
  const input = baseBundle((bundle) => {
    addPart(bundle, 'cape', 'cape_a', singleCellAt('cape', 38, 38));
    equip(bundle, 'cape', 'cape_a');
  });
  const before = JSON.stringify(input);
  const first = compileV2Character(input);
  assert.equal(JSON.stringify(input), before);
  const snapshot = Array.from(first.frames.idle.frames[0].rgba);
  const mutable = input as unknown as MutableBundle;
  mutable.palette.ramps.cloth[0] = '#ffffff';
  mutable.parts.cape.raster.default.grid = ['.'];
  const second = compileV2Character(input);
  assert.notDeepEqual(Array.from(second.frames.idle.frames[0].rgba), snapshot);
  assert.deepEqual(Array.from(first.frames.idle.frames[0].rgba), snapshot);
});

test('facing w mirrors every completed frame horizontally about x=31.5 and frame flip mirrors too', () => {
  const input = baseBundle((bundle) => {
    addPart(bundle, 'weapon', 'blade', singleCellAt('weapon', 38, 41));
    equip(bundle, 'weapon', 'blade');
    bundle.actionExtensions = [
      extension({ id: 'flipped', frames: [{ pose: 'default', durationMs: 100, flip: true }] }),
      extension({ id: 'plain', frames: [{ pose: 'default', durationMs: 100 }] }),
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
  // frame.flip mirrors on its own; facing w plus flip double-mirrors back to the east plain frame.
  assert.deepEqual(east.frames.flipped.frames[0].rgba, west.frames.plain.frames[0].rgba);
  assert.deepEqual(west.frames.flipped.frames[0].rgba, east.frames.plain.frames[0].rgba);
});

test('hideEquipment drops equipment and VFX but keeps supplied base body overrides', () => {
  const input = baseBundle((bundle) => {
    addPart(bundle, 'cape', 'cape_a', singleCellAt('cape', 38, 38));
    equip(bundle, 'cape', 'cape_a');
    addPart(bundle, 'vfx', 'spark', singleCellAt('vfx', 40, 36), { vfxId: 'vfx_slash_arc' });
    const head = structuredClone(HUMANOID_64_BASE.bodyParts.head.raster.default);
    bundle.palette.slotRamps.head = 'cloth';
    bundle.parts.head = { id: 'custom-head', slot: 'head', raster: { default: head } };
  });
  const full = compileV2Character(input);
  const hidden = compileV2Character(input, { hideEquipment: true });
  const frame = full.frames.idle.frames[0];
  assert.equal(frame.rgba[(38 * 64 + 38) * 4 + 3], 255, 'cape cell visible with equipment');
  const hiddenFrame = hidden.frames.idle.frames[0];
  assert.equal(alphaAt(hiddenFrame.rgba, 38, 38), 0, 'cape absent');
  assert.equal(alphaAt(hiddenFrame.rgba, 40, 36), 0, 'vfx absent');
  const headIndex = (28 * 64 + 29) * 4;
  assert.deepEqual(
    Array.from(hiddenFrame.rgba.slice(headIndex, headIndex + 4)),
    hexToRgba('#112233'),
    'supplied body override survives hideEquipment',
  );
});

test('hideEquipment filters pose warnings through scene visibility while keeping visible body warnings', () => {
  const input = baseBundle((bundle) => {
    const head = structuredClone(HUMANOID_64_BASE.bodyParts.head.raster.default);
    bundle.palette.slotRamps.head = 'cloth';
    bundle.parts.head = { id: 'custom-head', slot: 'head', raster: { default: head } };
    addPart(bundle, 'chest', 'plate', singleCellAt('chest', 32, 40));
    equip(bundle, 'chest', 'plate');
    addPart(bundle, 'helmet', 'helm', singleCellAt('helmet', 32, 30), { hidesSlots: ['hair'] });
    equip(bundle, 'helmet', 'helm');
    addPart(bundle, 'hair', 'locks', singleCellAt('hair', 32, 30));
    equip(bundle, 'hair', 'locks');
    addPart(bundle, 'weapon', 'blade', singleCellAt('weapon', 40, 41), { attackOnly: true });
    equip(bundle, 'weapon', 'blade');
    addPart(bundle, 'vfx', 'wind', singleCellAt('vfx', 40, 36), { vfxId: 'vfx_sprint_wind' });
    bundle.actionExtensions = [extension({
      id: 'probe',
      frames: [{ pose: 'thrust', durationMs: 100 }],
    })];
  });

  const posePaths = (result: V2ValidationResult): string[] =>
    result.issues
      .filter((issue) => issue.code === 'V2_POSE_MISSING' && issue.severity === 'warning')
      .map((issue) => issue.path);

  const full = compileV2Bundle(input);
  const fullPaths = posePaths(full.validation);
  assert.ok(fullPaths.includes('/parts/chest/raster/poses/thrust'), 'visible equipment warning present');
  assert.ok(fullPaths.includes('/parts/helmet/raster/poses/thrust'), 'visible helmet warning present');
  assert.ok(fullPaths.some((path) => path.startsWith('/parts/weapon/')), 'attackOnly weapon warning present in attack actions');
  assert.ok(fullPaths.some((path) => path.startsWith('/vfxParts/wind/')), 'eligible VFX warning present');
  assert.equal(
    fullPaths.some((path) => path.startsWith('/parts/hair/')),
    false,
    'helmet hidesSlots hair occlusion suppresses hair warnings',
  );
  assert.ok(fullPaths.includes('/parts/head/raster/poses/thrust'), 'visible body override warning present');

  const hidden = compileV2Bundle(input, { hideEquipment: true });
  const hiddenPaths = posePaths(hidden.validation);
  for (const prefix of ['/parts/chest/', '/parts/helmet/', '/parts/weapon/', '/vfxParts/wind/', '/parts/hair/']) {
    assert.equal(
      hiddenPaths.some((path) => path.startsWith(prefix)),
      false,
      `hideEquipment suppresses hidden part warning ${prefix}`,
    );
  }
  assert.ok(hiddenPaths.includes('/parts/head/raster/poses/thrust'), 'visible body override warning remains');
  assert.ok(hiddenPaths.some((path) => path.startsWith('/base/bodyParts/')), 'visible base body warnings remain');
});

test('compileV2Bundle threads hideEquipment into resolution so issues and diagnostics agree', () => {
  const input = baseBundle((bundle) => {
    const head = structuredClone(HUMANOID_64_BASE.bodyParts.head.raster.default);
    bundle.palette.slotRamps.head = 'cloth';
    bundle.parts.head = { id: 'custom-head', slot: 'head', raster: { default: head } };
    addPart(bundle, 'chest', 'plate', singleCellAt('chest', 32, 40));
    equip(bundle, 'chest', 'plate');
    addPart(bundle, 'helmet', 'helm', singleCellAt('helmet', 32, 30), { hidesSlots: ['hair'] });
    equip(bundle, 'helmet', 'helm');
    addPart(bundle, 'hair', 'locks', singleCellAt('hair', 32, 30));
    equip(bundle, 'hair', 'locks');
    addPart(bundle, 'vfx', 'wind', singleCellAt('vfx', 40, 36), { vfxId: 'vfx_sprint_wind' });
    bundle.actionExtensions = [extension({
      id: 'probe',
      frames: [{ pose: 'thrust', durationMs: 100 }],
    })];
  });

  const hidden = compileV2Bundle(input, { hideEquipment: true });
  const validationPaths = new Set(
    hidden.validation.issues
      .filter((issue) => issue.code === 'V2_POSE_MISSING')
      .map((issue) => issue.path),
  );
  const diagnosticPaths = new Set(
    hidden.character.diagnostics
      .filter((diagnostic) => diagnostic.code === 'POSE_MISSING')
      .map((diagnostic) => diagnostic.path),
  );
  for (const prefix of ['/parts/chest/', '/parts/helmet/', '/parts/hair/', '/vfxParts/wind/']) {
    assert.equal(
      [...validationPaths].some((path) => path.startsWith(prefix)),
      false,
      `hidden validation issue suppressed ${prefix}`,
    );
    assert.equal(
      [...diagnosticPaths].some((path) => path.startsWith(prefix)),
      false,
      `hidden frame diagnostic suppressed ${prefix}`,
    );
  }
  assert.ok(validationPaths.has('/parts/head/raster/poses/thrust'), 'visible body validation warning');
  assert.ok(diagnosticPaths.has('/parts/head/raster/poses/thrust'), 'visible body frame diagnostic');
  assert.deepEqual(diagnosticPaths, validationPaths, 'validation issues and frame diagnostics agree');

  const visibleHairBundle = baseBundle((bundle) => {
    addPart(bundle, 'hair', 'locks', singleCellAt('hair', 32, 30));
    equip(bundle, 'hair', 'locks');
    addPart(bundle, 'chest', 'plate', singleCellAt('chest', 32, 40));
    equip(bundle, 'chest', 'plate');
    bundle.actionExtensions = [extension({
      id: 'probe',
      frames: [{ pose: 'thrust', durationMs: 100 }],
    })];
  });
  const visibleHair = compileV2Bundle(visibleHairBundle);
  assert.ok(
    visibleHair.validation.issues.some((issue) => issue.path === '/parts/hair/raster/poses/thrust'),
    'visible hair warning appears when no helmet hides it',
  );
  assert.ok(
    visibleHair.character.diagnostics.some((diagnostic) => diagnostic.path === '/parts/hair/raster/poses/thrust'),
    'visible hair frame diagnostic appears',
  );
});

test('attackOnly weapon is omitted for non-attack presets and drawn for combat and extension actions', () => {
  const input = baseBundle((bundle) => {
    addPart(bundle, 'weapon', 'blade', singleCellAt('weapon', 40, 41), { attackOnly: true });
    equip(bundle, 'weapon', 'blade');
    bundle.actionExtensions = [extension({ id: 'custom_attack' })];
  });
  const character = compileV2Character(input);
  const sample = (id: string, frameIndex = 0) => {
    const rgba = character.frames[id].frames[frameIndex].rgba;
    const offset = (41 * 64 + 40) * 4;
    return Array.from(rgba.slice(offset, offset + 4)).join(',');
  };
  assert.equal(sample('idle'), '0,0,0,0', 'non-attack preset hides attackOnly weapon');
  // attack preset frame 0 (windup, dx=2) moves the cell to x=42.
  const attackOffset = (41 * 64 + 42) * 4;
  const attackPixels = character.frames.attack.frames[0].rgba;
  assert.deepEqual(
    Array.from(attackPixels.slice(attackOffset, attackOffset + 4)),
    hexToRgba('#112233'),
    'attack preset draws weapon at its frame offset',
  );
  assert.deepEqual(
    Array.from(character.frames.attack_dual.frames[0].rgba.slice((41 * 64 + 42) * 4, (41 * 64 + 42) * 4 + 4)),
    hexToRgba('#112233'),
  );
  assert.equal(sample('custom_attack'), '17,34,51,255', 'extensions are attack actions');
});

test('extensions compile after presets sorted lexicographically and honor frame offsets and layer subsets', () => {
  const input = baseBundle((bundle) => {
    addPart(bundle, 'weapon', 'blade', singleCellAt('weapon', 40, 41));
    equip(bundle, 'weapon', 'blade');
    bundle.actionExtensions = [
      extension({
        id: 'z_ext',
        loop: true,
        frames: [
          { pose: 'default', durationMs: 120, dx: 1, dy: -1 },
          { pose: 'default', durationMs: 180, dx: 0, dy: 0 },
        ],
        layers: ['weapon'],
      }),
      extension({ id: 'a_ext', frames: [{ pose: 'default', durationMs: 90 }], layers: ['legs'] }),
    ];
  });
  const character = compileV2Character(input);
  assert.deepEqual(
    Object.keys(character.frames),
    [...PRESET_ACTION_IDS, 'a_ext', 'z_ext'],
  );
  assert.equal(character.frames.z_ext.frames.length, 2);
  assert.equal(character.frames.z_ext.frames[0].durationMs, 120);
  assert.equal(character.frames.z_ext.frames[1].durationMs, 180);
  const movedIndex = (40 * 64 + 41) * 4;
  assert.deepEqual(
    Array.from(character.frames.z_ext.frames[0].rgba.slice(movedIndex, movedIndex + 4)),
    hexToRgba('#112233'),
    'dx=1, dy=-1 moves the weapon cell from (40,41) to (41,40)',
  );
  const baseIndex = (41 * 64 + 40) * 4;
  assert.deepEqual(
    Array.from(character.frames.z_ext.frames[1].rgba.slice(baseIndex, baseIndex + 4)),
    hexToRgba('#112233'),
  );
  const aFrame = character.frames.a_ext.frames[0].rgba;
  let alphaCount = 0;
  for (let offset = 3; offset < aFrame.length; offset += 4) {
    if (aFrame[offset] !== 0) alphaCount += 1;
  }
  assert.ok(alphaCount > 0, 'legs layer still paints base legs');
  const weaponIndex = (41 * 64 + 40) * 4;
  assert.deepEqual(Array.from(aFrame.slice(weaponIndex, weaponIndex + 4)), [0, 0, 0, 0]);
});

test('extension layer array order never reorders passes or changes output', () => {
  const build = (layers: string[]) => baseBundle((bundle) => {
    addPart(bundle, 'cape', 'cape_a', singleCellAt('cape', 38, 38));
    equip(bundle, 'cape', 'cape_a');
    addPart(bundle, 'weapon', 'blade', singleCellAt('weapon', 38, 41));
    equip(bundle, 'weapon', 'blade');
    bundle.actionExtensions = [
      extension({
        id: 'ordered',
        frames: [{ pose: 'default', durationMs: 100 }],
        layers: layers as ActionExtension['layers'],
      }),
    ];
  });
  const forward = compileV2Character(build(['cape', 'weapon', 'legs', 'torso']));
  const reversed = compileV2Character(build(['torso', 'legs', 'weapon', 'cape']));
  assert.deepEqual(forward.frames.ordered.frames[0].rgba, reversed.frames.ordered.frames[0].rgba);
});

test('per-part pose fallback drives resolvedPose, poseCoverage and POSE_MISSING warnings from part rasters', () => {
  const thrustGrid = singleCellAt('head', 32, 30);
  const input = baseBundle((bundle) => {
    const head = structuredClone(HUMANOID_64_BASE.bodyParts.head.raster.default);
    bundle.palette.slotRamps.head = 'cloth';
    bundle.parts.head = {
      id: 'custom-head',
      slot: 'head',
      raster: { default: head, poses: { thrust: thrustGrid } },
    };
    addPart(bundle, 'chest', 'plate', singleCellAt('chest', 32, 40));
    equip(bundle, 'chest', 'plate');
    bundle.actionExtensions = [extension({
      id: 'thrust_ext',
      frames: [{ pose: 'thrust', durationMs: 100 }],
    })];
  });
  const { character, validation } = compileV2Bundle(input);
  const frame = character.frames.thrust_ext.frames[0];
  assert.equal(frame.requestedPose, 'thrust');
  assert.equal(frame.resolvedPose, 'thrust', 'supplied body part carries an exact thrust raster');
  assert.equal(validation.ok, true);
  assert.ok(validation.issues.some(
    (issue) => issue.code === 'V2_POSE_MISSING' && issue.severity === 'warning',
  ));

  const coverage = character.poseCoverage.thrust_ext;
  const exactThrust = coverage.find((entry) =>
    entry.requested === 'thrust' && entry.resolved === 'thrust' && entry.source === 'exact');
  assert.ok(exactThrust, 'exact thrust coverage entry exists');
  assert.deepEqual(exactThrust.partIds, ['custom-head']);
  const baseFallback = coverage.find((entry) =>
    entry.requested === 'thrust' && entry.resolved === 'default' && entry.source === 'base');
  assert.ok(baseFallback, 'base body fallback coverage exists');
  assert.deepEqual(
    baseFallback.partIds,
    ['torso', 'bust', 'arms', 'legs'],
    'head is exact and does not appear in base fallback partIds',
  );

  const warnings = character.diagnostics.filter((entry) =>
    entry.actionId === 'thrust_ext' && entry.code === 'POSE_MISSING');
  assert.ok(warnings.length > 0);
  assert.ok(warnings.every((entry) => entry.severity === 'warning'));
  assert.ok(warnings.every((entry) => entry.frameIndex === 0));
  assert.equal(warnings.some((entry) => entry.details.partId === 'custom-head'), false);
});

function expectValidationError(input: V2Bundle): V2ValidationResult {
  try {
    compileV2Bundle(input);
  } catch (error) {
    assert.ok(error instanceof V2ValidationError);
    return { ok: false, issues: error.issues };
  }
  assert.fail('expected V2ValidationError');
}

test('vfxParts, vfx map and vfxRamps must be mutually consistent at validation time', () => {
  const missingRamp = baseBundle((bundle) => {
    bundle.vfxParts = {
      spark: { id: 'spark', slot: 'vfx', raster: { default: singleCellAt('vfx', 40, 36) }, vfxId: 'vfx_slash_arc' },
    };
    bundle.vfx = { vfx_slash_arc: 'spark' };
  });
  const result = expectValidationError(missingRamp);
  assert.ok(result.issues.some((issue) => issue.code === 'V2_PALETTE_INVALID' && issue.path.includes('vfxRamps')));

  const wrongMap = baseBundle((bundle) => {
    addPart(bundle, 'vfx', 'spark', singleCellAt('vfx', 40, 36), { vfxId: 'vfx_slash_arc' });
    bundle.vfx = { vfx_slash_arc: 'other' };
  });
  const mapResult = expectValidationError(wrongMap);
  assert.ok(mapResult.issues.some((issue) => issue.code === 'V2_PART_UNRESOLVED'));

  const valid = baseBundle((bundle) => {
    addPart(bundle, 'vfx', 'spark', singleCellAt('vfx', 40, 36), { vfxId: 'vfx_slash_arc' });
  });
  assert.equal(compileV2Bundle(valid).validation.ok, true);
});

test('compileV2Bundle rejects invalid input with V2ValidationError and never compiles a partial bundle', () => {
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

test('frozen base joints and default ramps are intact and drive compiled base pixels', () => {
  assert.deepEqual(HUMANOID_64_BASE.joints.neck, [32, 27]);
  assert.deepEqual(HUMANOID_64_BASE.joints.shoulder_l, [29, 32]);
  assert.deepEqual(HUMANOID_64_BASE.joints.hip_r, [34, 42]);
  assert.deepEqual(HUMANOID_64_BASE.defaultRamps.body_primary, ['#6b7280', '#374151']);
  assert.deepEqual(HUMANOID_64_BASE.defaultRamps.body_skin, ['#d1a07a', '#9c6b4d']);
  assert.equal(Object.isFrozen(HUMANOID_64_BASE.joints), true);
  assert.equal(Object.isFrozen(HUMANOID_64_BASE.defaultRamps), true);
  assert.equal(Object.isFrozen(HUMANOID_64_BASE.defaultRamps.body_primary), true);
  const character = compileV2Character(baseBundle());
  const rgba = character.frames.idle.frames[0].rgba;
  const at = (x: number, y: number) => {
    const index = (y * 64 + x) * 4;
    return [rgba[index], rgba[index + 1], rgba[index + 2], rgba[index + 3]];
  };
  assert.deepEqual(at(30, 26), hexToRgba('#9c6b4d'), 'head grid symbol 2 uses body_skin[1]');
  assert.deepEqual(at(32, 29), hexToRgba('#d1a07a'), 'head grid symbol 1 uses body_skin[0]');
  assert.deepEqual(at(31, 41), hexToRgba('#6b7280'), 'torso uses body_primary[0]');
});
