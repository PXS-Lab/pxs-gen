import type { CharacterBundle, DirectionId } from '@pxs-gen/protocol';
import { RuntimeError } from './index.ts';

const ADMITTED_FACINGS: Record<string, readonly DirectionId[]> = {
  '2dir': ['e', 'w'],
  '4dir': ['e', 'w', 'n', 's'],
  '8dir': ['e', 'w', 'n', 's', 'ne', 'nw', 'se', 'sw'],
  '3d': ['e', 'w', 'n', 's', 'ne', 'nw', 'se', 'sw'],
};

export function assertEquip(bundle: CharacterBundle, slot: string, part: string): void {
  if (!Object.hasOwn(bundle.rig.slots, slot)) {
    throw new RuntimeError('UNKNOWN_SLOT', `slot "${slot}" is not declared`);
  }
  const asset = Object.hasOwn(bundle.parts, part) ? bundle.parts[part] : undefined;
  if (!asset || asset.slot !== slot) {
    throw new RuntimeError('PART_SLOT_MISMATCH', `part "${part}" does not attach to slot "${slot}"`);
  }
}

export function assertUnequip(bundle: CharacterBundle, slot: string): void {
  const def = Object.hasOwn(bundle.rig.slots, slot) ? bundle.rig.slots[slot] : undefined;
  if (!def) throw new RuntimeError('UNKNOWN_SLOT', `slot "${slot}" is not declared`);
  if (def.required === true) throw new RuntimeError('SLOT_REQUIRED', `slot "${slot}" is required`);
}

export function assertFacing(bundle: CharacterBundle, direction: DirectionId): void {
  const admitted = ADMITTED_FACINGS[bundle.rig.facing.mode] ?? [];
  if (!admitted.includes(direction)) {
    throw new RuntimeError('FACING_NOT_ADMITTED', `facing "${String(direction)}" is not admitted by mode "${bundle.rig.facing.mode}"`);
  }
}

/** Route graph: one edge `u -> v` per actionMap entry and per part actionOverrides entry. */
export function buildRouteDag(bundle: CharacterBundle): Map<string, string[]> {
  const edges = new Map<string, string[]>();
  const addEdge = (from: string, to: string): void => {
    const list = edges.get(from);
    if (!list) edges.set(from, [to]);
    else if (!list.includes(to)) list.push(to);
    if (!edges.has(to)) edges.set(to, []);
  };
  if (bundle.actionMap) {
    for (const [from, to] of Object.entries(bundle.actionMap)) {
      if (typeof from === 'string' && typeof to === 'string') addEdge(from, to);
    }
  }
  for (const part of Object.values(bundle.parts)) {
    if (!part?.actionOverrides) continue;
    for (const [from, to] of Object.entries(part.actionOverrides)) {
      if (typeof from === 'string' && typeof to === 'string') addEdge(from, to);
    }
  }
  return edges;
}

export function assertRouteAcyclic(bundle: CharacterBundle): void {
  const edges = buildRouteDag(bundle);
  const visiting = new Set<string>();
  const done = new Set<string>();
  const visit = (node: string): void => {
    if (done.has(node)) return;
    if (visiting.has(node)) throw new RuntimeError('ROUTE_CYCLE', `route graph contains a cycle at "${node}"`);
    visiting.add(node);
    for (const next of edges.get(node) ?? []) visit(next);
    visiting.delete(node);
    done.add(node);
  };
  for (const node of edges.keys()) visit(node);
}
