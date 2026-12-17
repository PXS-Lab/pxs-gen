import { BODY_SLOTS, EQUIPMENT_SLOTS } from '@pxs-gen/protocol';

const EQUIPMENT_SET = new Set(EQUIPMENT_SLOTS);
const VALID_SLOTS = new Set([...BODY_SLOTS, ...EQUIPMENT_SLOTS, 'vfx']);

function deriveBundle(source, disabled) {
  const parts = { ...(source.parts ?? {}) };
  const equipment = { ...(source.equipment ?? {}) };
  for (const slot of disabled) {
    if (slot === 'vfx') continue;
    delete parts[slot];
    if (EQUIPMENT_SET.has(slot)) delete equipment[slot];
  }
  const derived = { ...source, parts, equipment };
  if (disabled.has('vfx')) {
    if (source.vfxParts !== undefined) delete derived.vfxParts;
    if (source.vfx !== undefined) derived.vfx = {};
  } else {
    if (source.vfxParts !== undefined) derived.vfxParts = { ...source.vfxParts };
    if (source.vfx !== undefined) derived.vfx = { ...source.vfx };
  }
  if (Array.isArray(source.actionExtensions)) {
    derived.actionExtensions = [...source.actionExtensions];
  }
  return derived;
}

export function setSlotEnabled(state, slot, enabled) {
  if (!state || typeof state !== 'object' || !state.source) {
    throw new TypeError('A viewer slot state with a source bundle is required');
  }
  if (!VALID_SLOTS.has(slot)) throw new RangeError(`Unknown slot: ${slot}`);
  if (typeof enabled !== 'boolean') throw new TypeError('enabled must be a boolean');
  const disabled = new Set(state.disabled ?? []);
  if (enabled) disabled.delete(slot);
  else disabled.add(slot);
  return {
    source: state.source,
    derived: deriveBundle(state.source, disabled),
    disabled,
  };
}
