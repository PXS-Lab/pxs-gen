import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import type {
  CharacterBundle,
  ClipKeyframe,
  DirectionId,
  PartAsset,
  Pxs2DRepresentation,
  Pxs2DSymbolDef,
} from '@pxs-gen/protocol';

import { bakeToBundle, validateBakeSpec } from '../../bakery/src/index.ts';
import { conceptBundle } from '../../workspace/test/fixtures.ts';
import { exportBundleAseprite, importAsepriteParts, parseAseprite } from '../src/index.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

function loadTemplate(id: string): CharacterBundle {
  const root = join(REPO_ROOT, 'fixtures/templates', id);
  const character = JSON.parse(readFileSync(join(root, 'character.json'), 'utf8')) as Omit<CharacterBundle, 'parts'>;
  const parts: Record<string, PartAsset> = {};
  for (const name of readdirSync(join(root, 'parts'))) {
    if (!name.endsWith('.json')) continue;
    const part = JSON.parse(readFileSync(join(root, 'parts', name), 'utf8')) as PartAsset;
    parts[part.id] = part;
  }
  return { ...character, parts };
}

function symbolKey(def: Pxs2DSymbolDef): string {
  return JSON.stringify({
    kind: def.kind ?? 'color',
    slot: def.slot ?? null,
    shade: def.shade ?? null,
    rgba: def.rgba ?? null,
  });
}

function usedSymbols(payload: Pxs2DRepresentation, poses: ReadonlySet<string>): Pxs2DSymbolDef[] {
  const chars = new Set<string>();
  const collect = (grid: readonly string[] | undefined): void => {
    for (const row of grid ?? []) for (const ch of row) if (ch !== '.' && ch !== ' ') chars.add(ch);
  };
  collect(payload.grid);
  for (const pose of poses) collect(payload.variants?.[pose]?.grid);
  const defs: Pxs2DSymbolDef[] = [];
  for (const ch of chars) {
    const def = payload.symbols?.[ch];
    if (def) defs.push(def);
  }
  return defs;
}

function resolved(payload: Pxs2DRepresentation, pose: string): { grid: string[]; anchor: [number, number] } {
  const variant = pose === 'default' ? undefined : payload.variants?.[pose];
  return {
    grid: variant?.grid ?? payload.grid ?? [],
    anchor: variant?.anchor ?? payload.anchor ?? [0, 0],
  };
}

function framesFor(clip: { frames: ClipKeyframe[]; facingClips?: Partial<Record<DirectionId, ClipKeyframe[]>> }, facing?: DirectionId): ClipKeyframe[] {
  return (facing === undefined ? undefined : clip.facingClips?.[facing]) ?? clip.frames;
}

function assertRoundTrip(bundle: CharacterBundle, actionId: string, facing?: DirectionId): void {
  const baseSnapshot = structuredClone(bundle);
  const first = exportBundleAseprite(bundle, { actionId, facing });
  const second = exportBundleAseprite(bundle, { actionId, facing });
  assert.deepEqual([...first], [...second], 'export bytes must be deterministic');
  assert.deepEqual(bundle, baseSnapshot, 'export must not mutate the bundle');

  const doc = parseAseprite(first);
  const docSnapshot = structuredClone(doc);
  const imported = importAsepriteParts(doc, { base: bundle, mode: 'replace' });
  assert.deepEqual(doc, docSnapshot, 'import must not mutate the document');
  assert.deepEqual(bundle, baseSnapshot, 'import must not mutate the base bundle');
  assert.deepEqual(imported.warnings, []);

  const action = bundle.actions[actionId];
  const clip = bundle.clips[action.clipId];
  const frames = framesFor(clip, facing);
  const poses = new Set<string>(['default']);
  for (const frame of frames) {
    for (const transform of Object.values(frame.sockets ?? {})) {
      if (transform.pose !== undefined) poses.add(transform.pose);
    }
  }

  const tag = doc.tags.find((entry) => entry.name === actionId);
  assert.ok(tag, `tag ${actionId}`);
  assert.equal(tag.from, 0);
  assert.equal(tag.to, frames.length - 1);
  assert.equal(tag.direction, 0);
  assert.equal(tag.repeat, action.loop ? 1 : 0);

  const importedAction = imported.actions.find((entry) => entry.id === actionId);
  assert.ok(importedAction, `imported action ${actionId}`);
  assert.deepEqual(importedAction.events, action.events);

  const importedClip = imported.clips.find((entry) => entry.id === clip.id);
  assert.ok(importedClip, `imported clip ${clip.id}`);
  const importedFrames = framesFor(importedClip, facing);
  assert.equal(importedFrames.length, frames.length);
  assert.deepEqual(importedFrames.map((frame) => frame.durationMs), frames.map((frame) => frame.durationMs));

  for (const [slot, definition] of Object.entries(bundle.palette.slots)) {
    assert.deepEqual(imported.paletteSlots[slot]?.baseColor, definition.baseColor, `palette slot ${slot}`);
  }

  for (const part of imported.parts) {
    const basePart = bundle.parts[part.id];
    if (!basePart) continue;
    const basePayload = basePart.representations['pxs-2d'] as Pxs2DRepresentation;
    const importedPayload = part.representations['pxs-2d'] as Pxs2DRepresentation;
    assert.deepEqual(importedPayload.grid ?? [], basePayload.grid ?? [], `part ${part.id} base grid`);
    for (const pose of poses) {
      const expected = resolved(basePayload, pose);
      const actual = resolved(importedPayload, pose);
      if (pose !== 'default' && expected.grid.length === 0) continue;
      assert.deepEqual(actual.anchor, expected.anchor, `part ${part.id} pose ${pose} anchor`);
      if (pose === 'default') {
        assert.deepEqual(actual.grid, expected.grid, `part ${part.id} base grid`);
      } else if (basePayload.variants?.[pose] !== undefined || actual.grid.length > 0) {
        assert.deepEqual(actual.grid, expected.grid, `part ${part.id} pose ${pose} grid`);
      }
    }
    const importedSymbols = Object.values(importedPayload.symbols ?? {}).map(symbolKey);
    for (const def of usedSymbols(basePayload, poses)) {
      const key = symbolKey(def);
      const matched = importedSymbols.includes(key)
        || (def.kind === 'ink' && Object.values(importedPayload.symbols ?? {}).some((candidate) => candidate.kind === 'ink'));
      assert.ok(matched, `part ${part.id} missing symbol ${key}`);
    }
    for (const def of Object.values(basePayload.symbols ?? {})) {
      if (def.rgba === undefined || def.kind === 'ink') continue;
      assert.ok(importedSymbols.includes(symbolKey(def)), `part ${part.id} missing adaptive symbol ${symbolKey(def)}`);
    }
  }
}

test('flagship template bundles round-trip across 48/72/128/256 for every action', () => {
  for (const tier of [48, 72, 128, 256] as const) {
    const bundle = loadTemplate(`pro-vanguard-${String(tier)}`);
    for (const actionId of Object.keys(bundle.actions)) {
      assertRoundTrip(bundle, actionId);
    }
  }
});

test('baked multi-pose rigs with per-pose variant grids round-trip across 48/72/128/256', () => {
  const fixture = JSON.parse(
    readFileSync(join(REPO_ROOT, 'packages/bakery/test/fixtures/rig-vanguard.json'), 'utf8'),
  ) as Record<string, unknown>;
  for (const tier of [48, 72, 128, 256] as const) {
    const spec = validateBakeSpec({ ...fixture, tier, facing: '4dir', actions: ['idle'] });
    const bundle = bakeToBundle(spec, { craft: false });
    const part = bundle.parts[Object.keys(bundle.parts)[0]];
    const payload = part.representations['pxs-2d'] as Pxs2DRepresentation;
    assert.ok(Object.keys(payload.variants ?? {}).length > 0, `baked tier ${String(tier)} has pose variants`);
    for (const actionId of Object.keys(bundle.actions)) assertRoundTrip(bundle, actionId);
    assertRoundTrip(bundle, 'idle', 'e');
  }
});

test('mirrored facing clips round-trip canonical anchor and pixels for w/sw/nw', () => {
  const bundle = loadTemplate('pro-vanguard-48');
  const rig2d = bundle.rig.extensions?.['pxs.rig2d'] as { facingMirrors?: Partial<Record<DirectionId, boolean>> } | undefined;
  assert.equal(rig2d?.facingMirrors?.w, true, 'template declares mirrored facing');
  for (const facing of ['w', 'sw', 'nw'] as const) {
    assertRoundTrip(bundle, 'idle', facing);
  }
});

test('per-frame partOverride pixels and relationship round-trip to the override part', () => {
  const bundle = conceptBundle(48);
  const basePayload = bundle.parts.body.representations['pxs-2d'] as Pxs2DRepresentation;
  const altPayload = structuredClone(basePayload);
  altPayload.grid = [...(basePayload.grid ?? [])].reverse();
  bundle.parts.body_alt = {
    ...structuredClone(bundle.parts.body),
    id: 'body_alt',
    name: 'body_alt',
    representations: { 'pxs-2d': altPayload },
  };
  bundle.clips.idle.frames = [
    { durationMs: 100, sockets: {} },
    { durationMs: 100, sockets: { body: { partOverride: 'body_alt' } } },
  ];

  assertRoundTrip(bundle, 'idle');

  const doc = parseAseprite(exportBundleAseprite(bundle, { actionId: 'idle' }));
  assert.equal(doc.layers.length, 2, 'equipped and override parts use distinct layers');
  const imported = importAsepriteParts(doc, { base: bundle, mode: 'replace' });
  const body = imported.parts.find((part) => part.id === 'body');
  const alt = imported.parts.find((part) => part.id === 'body_alt');
  assert.ok(body && alt);
  assert.deepEqual((body.representations['pxs-2d'] as Pxs2DRepresentation).grid, basePayload.grid);
  assert.deepEqual((alt.representations['pxs-2d'] as Pxs2DRepresentation).grid, altPayload.grid);
  assert.deepEqual((alt.representations['pxs-2d'] as Pxs2DRepresentation).anchor, altPayload.anchor);
  const clip = imported.clips.find((entry) => entry.id === 'idle');
  assert.equal(clip?.frames[1].sockets?.body?.partOverride, 'body_alt');
});

test('adaptive concept-imported bundles keep explicit rgba symbols across 48/72/128/256', () => {
  for (const tier of [48, 72, 128, 256] as const) {
    const bundle = conceptBundle(tier);
    const payload = bundle.parts.body.representations['pxs-2d'] as Pxs2DRepresentation;
    const adaptive = Object.values(payload.symbols ?? {}).filter((def) => def.rgba !== undefined);
    assert.ok(adaptive.length > 0, `concept tier ${String(tier)} has explicit rgba symbols`);
    assertRoundTrip(bundle, 'idle');
  }
});
