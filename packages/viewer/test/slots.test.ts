import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
  ACTION_LIB_VERSION,
  BASE_ID,
  BODY_SLOTS,
  EQUIPMENT_SLOTS,
  type ActionExtension,
  type PoseRaster,
  type V2Bundle,
} from '@pxs-gen/protocol';
import { compileV2Bundle } from '@pxs-gen/pixel';

import { setSlotEnabled } from '../assets/slots.js';

const CLOTH = ['#112233', '#445566', '#778899'];
const VFX_SLOT = 'vfx';

interface MutablePart {
  id: string;
  slot: string;
  raster: { default: PoseRaster };
  vfxId?: string;
}

interface MutableBundle {
  schemaVersion: string;
  id: string;
  base: string;
  actionLib: string;
  palette: {
    ramps: Record<string, string[]>;
    slotRamps: Record<string, string>;
    vfxRamps?: Record<string, string>;
    outline: string;
    ink: string;
  };
  parts: Record<string, MutablePart>;
  vfxParts?: Record<string, MutablePart>;
  equipment: Record<string, string>;
  vfx?: Record<string, string>;
  actionExtensions: ActionExtension[];
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child);
  }
  return value;
}

function fullBundle(): V2Bundle {
  const parts: Record<string, MutablePart> = {};
  const slotRamps: Record<string, string> = {};
  const equipment: Record<string, string> = {};
  const supply = (slot: string): void => {
    const id = `${slot}-part`;
    parts[slot] = {
      id,
      slot,
      raster: { default: { grid: ['1'], anchor: [0, 0] } },
    };
    slotRamps[slot] = 'cloth';
  };
  for (const slot of BODY_SLOTS) supply(slot);
  for (const slot of EQUIPMENT_SLOTS) {
    supply(slot);
    equipment[slot] = `${slot}-part`;
  }
  const bundle: MutableBundle = {
    schemaVersion: 'pxs-gen/2.0',
    id: 'hero',
    base: BASE_ID,
    actionLib: ACTION_LIB_VERSION,
    palette: {
      ramps: { cloth: [...CLOTH] },
      slotRamps,
      vfxRamps: { vfx_slash_arc: 'cloth' },
      outline: 'classic_ink',
      ink: '#000000',
    },
    parts,
    vfxParts: {
      spark: {
        id: 'spark',
        slot: 'vfx',
        vfxId: 'vfx_slash_arc',
        raster: { default: { grid: ['1'], anchor: [0, 0] } },
      },
    },
    equipment,
    vfx: { vfx_slash_arc: 'spark' },
    actionExtensions: [],
  };
  return bundle as unknown as V2Bundle;
}

function initialState(source: V2Bundle) {
  return { source, derived: source, disabled: new Set<string>() };
}

test('setSlotEnabled covers 5 body slots, 8 equipment slots and VFX with immutable source and recompile', () => {
  assert.equal(BODY_SLOTS.length, 5);
  assert.equal(EQUIPMENT_SLOTS.length, 8);
  const raw = fullBundle();
  const snapshot = JSON.parse(JSON.stringify(raw));
  const source = deepFreeze(raw);
  const state = initialState(source);
  const { character: original } = compileV2Bundle(source);
  void original;

  for (const slot of BODY_SLOTS) {
    const next = setSlotEnabled(state, slot, false);
    assert.equal(next.source, source);
    assert.equal(next.derived === source, false);
    assert.equal(next.derived.parts === source.parts, false);
    assert.equal(next.disabled.has(slot), true);
    assert.equal(next.disabled.size, 1);
    assert.equal(next.derived.parts[slot], undefined);
    assert.deepEqual(next.derived.equipment, source.equipment);
    const manual = {
      ...source,
      parts: Object.fromEntries(
        Object.entries(source.parts).filter(([key]) => key !== slot),
      ),
    } as V2Bundle;
    const compiled = compileV2Bundle(next.derived).character;
    const expected = compileV2Bundle(manual).character;
    assert.equal(compiled.contentHash, expected.contentHash);
    assert.notEqual(compiled.contentHash, original.contentHash);
    const restored = setSlotEnabled(next, slot, true);
    assert.equal(restored.disabled.size, 0);
    assert.equal(compileV2Bundle(restored.derived).character.contentHash, original.contentHash);
  }

  for (const slot of EQUIPMENT_SLOTS) {
    const next = setSlotEnabled(state, slot, false);
    assert.equal(next.source, source);
    assert.equal(next.disabled.has(slot), true);
    assert.equal(next.derived.equipment[slot], undefined);
    assert.equal(next.derived.parts[slot], undefined);
    const manual = {
      ...source,
      parts: Object.fromEntries(
        Object.entries(source.parts).filter(([key]) => key !== slot),
      ),
      equipment: Object.fromEntries(
        Object.entries(source.equipment).filter(([key]) => key !== slot),
      ),
    } as V2Bundle;
    const compiled = compileV2Bundle(next.derived).character;
    const expected = compileV2Bundle(manual).character;
    assert.equal(compiled.contentHash, expected.contentHash);
    assert.notEqual(compiled.contentHash, original.contentHash);
    const restored = setSlotEnabled(next, slot, true);
    assert.equal(restored.disabled.size, 0);
    assert.equal(restored.derived.equipment[slot], source.equipment[slot]);
    assert.equal(restored.derived.parts[slot], source.parts[slot]);
    assert.equal(compileV2Bundle(restored.derived).character.contentHash, original.contentHash);
  }

  const noVfx = setSlotEnabled(state, VFX_SLOT, false);
  assert.equal(noVfx.source, source);
  assert.equal(noVfx.disabled.has(VFX_SLOT), true);
  assert.equal(Object.keys(noVfx.derived.vfx ?? {}).length, 0);
  assert.equal(noVfx.derived.vfxParts, undefined);
  const { vfxParts: _vfxParts, vfx: _vfx, ...rest } = source;
  const manualNoVfx = { ...rest, vfx: {} } as V2Bundle;
  const noVfxCharacter = compileV2Bundle(noVfx.derived).character;
  assert.equal(noVfxCharacter.contentHash, compileV2Bundle(manualNoVfx).character.contentHash);
  assert.notEqual(noVfxCharacter.contentHash, original.contentHash);
  const restoredVfx = setSlotEnabled(noVfx, VFX_SLOT, true);
  assert.equal(restoredVfx.disabled.size, 0);
  assert.deepEqual(restoredVfx.derived.vfx, source.vfx);
  assert.deepEqual(restoredVfx.derived.vfxParts, source.vfxParts);
  assert.equal(compileV2Bundle(restoredVfx.derived).character.contentHash, original.contentHash);

  assert.deepEqual(JSON.parse(JSON.stringify(source)), snapshot);
  assert.throws(() => setSlotEnabled(state, 'unknown_slot', false), /unknown slot/i);
  assert.throws(
    () => setSlotEnabled(state, 'head', 'yes' as unknown as boolean),
    /boolean/i,
  );
});

test('all 14 viewer slots can be disabled together and restored without mutating the source', () => {
  const source = deepFreeze(fullBundle());
  const snapshot = JSON.parse(JSON.stringify(source));
  const originalHash = compileV2Bundle(source).character.contentHash;
  const slots = [...BODY_SLOTS, ...EQUIPMENT_SLOTS, VFX_SLOT];
  let state = initialState(source);
  for (const slot of slots) {
    state = setSlotEnabled(state, slot, false);
  }
  assert.equal(state.disabled.size, 14);
  for (const slot of BODY_SLOTS) assert.equal(state.derived.parts[slot], undefined);
  for (const slot of EQUIPMENT_SLOTS) {
    assert.equal(state.derived.parts[slot], undefined);
    assert.equal(state.derived.equipment[slot], undefined);
  }
  assert.equal(Object.keys(state.derived.vfx ?? {}).length, 0);
  assert.equal(state.derived.vfxParts, undefined);
  const hiddenCharacter = compileV2Bundle(state.derived).character;
  assert.notEqual(hiddenCharacter.contentHash, originalHash);
  assert.equal(state.source, source);

  for (const slot of slots) {
    state = setSlotEnabled(state, slot, true);
  }
  assert.equal(state.disabled.size, 0);
  assert.equal(compileV2Bundle(state.derived).character.contentHash, originalHash);
  assert.deepEqual(JSON.parse(JSON.stringify(source)), snapshot);
});

test('slots module stays DOM-free and app wires all slot controls plus VFX', async () => {
  const [slotsSource, appSource] = await Promise.all([
    readFile(new URL('../assets/slots.js', import.meta.url), 'utf8'),
    readFile(new URL('../assets/app.js', import.meta.url), 'utf8'),
  ]);
  for (const source of [slotsSource, appSource]) {
    assert.doesNotMatch(source, /\bfrom\s+['"]node:|\brequire\(|\bimport\s*\(\s*['"]node:/);
    assert.doesNotMatch(source, /\bfetch\(|XMLHttpRequest|WebSocket|EventSource|\/api\//);
    assert.doesNotMatch(source, /sessionStorage|localStorage|Authorization/);
    assert.doesNotMatch(source, /\b(putImageData|createImageData|getImageData|fillRect)\b/);
  }
  assert.doesNotMatch(slotsSource, /\b(document|window)\b/);
  assert.match(appSource, /\bsetSlotEnabled\(/);
  assert.match(appSource, /\bBODY_SLOTS\b/);
  assert.match(appSource, /\bEQUIPMENT_SLOTS\b/);
  assert.match(appSource, /Body slots/);
  assert.match(appSource, /Equipment slots/);
  assert.match(appSource, /VFX/);
});
