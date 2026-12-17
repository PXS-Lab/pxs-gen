import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  ACTION_LIBRARY,
  ACTION_LIB_VERSION,
  BASE_ID,
  BODY_SLOTS,
  EQUIPMENT_SLOTS,
  HUMANOID_64_BASE,
  POSE_VARIANTS,
  PRESET_ACTION_IDS,
  REQUIRED_LAYER_POSES,
  SLOT_ANCHORS,
  hashBytes,
  validateV2Bundle,
  type CharacterSlot,
  type PoseRaster,
  type V2Bundle,
} from '@pxs-gen/protocol';
import { compileV2Bundle } from '@pxs-gen/pixel';

const ARCHETYPE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)));
const ARCHETYPES = ['knight', 'mage', 'rogue', 'engineer', 'archer'] as const;
type Archetype = typeof ARCHETYPES[number];

const REQUIRED_EQUIPMENT: Readonly<Record<Archetype, readonly (keyof typeof SLOT_ANCHORS)[]>> = {
  knight: ['helmet', 'chest', 'arms_gear', 'legs_gear', 'cape', 'weapon', 'offhand'],
  mage: ['hair', 'chest', 'legs_gear', 'weapon', 'offhand'],
  rogue: ['hair', 'chest', 'arms_gear', 'legs_gear', 'cape', 'weapon', 'offhand'],
  engineer: ['helmet', 'chest', 'arms_gear', 'legs_gear', 'weapon', 'offhand'],
  archer: ['hair', 'chest', 'arms_gear', 'legs_gear', 'cape', 'weapon', 'offhand'],
};

const FORBIDDEN_EQUIPMENT: Readonly<Record<Archetype, readonly string[]>> = {
  knight: [],
  mage: ['helmet'],
  rogue: ['helmet'],
  engineer: [],
  archer: ['helmet'],
};

interface ManifestEntry {
  path: string;
  sha256: string;
  sourceKind: string;
  author: string;
  license: string;
}

interface Manifest {
  schema: string;
  packId: string;
  license: string;
  provenance: string;
  attestation: string;
  files: ManifestEntry[];
}

interface LoadedArchetype {
  id: Archetype;
  raw: Buffer;
  bundleText: string;
  bundle: V2Bundle;
  manifestText: string;
  manifest: Manifest;
}

function loadArchetype(id: Archetype): LoadedArchetype {
  const dir = join(ARCHETYPE_ROOT, id);
  const raw = readFileSync(join(dir, 'character.json'));
  const manifestRaw = readFileSync(join(dir, 'LICENSE-MANIFEST.json'));
  return {
    id,
    raw,
    bundleText: raw.toString('utf8'),
    bundle: JSON.parse(raw.toString('utf8')) as V2Bundle,
    manifestText: manifestRaw.toString('utf8'),
    manifest: JSON.parse(manifestRaw.toString('utf8')) as Manifest,
  };
}

function slotMask(bundle: V2Bundle, slot: CharacterSlot): Set<number> {
  const part = bundle.parts[slot];
  const cells = new Set<number>();
  if (!part) return cells;
  const [anchorX, anchorY] = SLOT_ANCHORS[slot];
  const originX = 32 + anchorX;
  const originY = 50 + anchorY;
  const { grid, anchor } = part.raster.default;
  for (let row = 0; row < grid.length; row += 1) {
    const line = grid[row];
    for (let col = 0; col < line.length; col += 1) {
      if (line[col] === '.' || line[col] === ' ') continue;
      const x = originX + col - anchor[0];
      const y = originY + row - anchor[1];
      assert.ok(x >= 0 && y >= 0 && x < 64 && y < 64, `${bundle.id}/${slot} cell in bounds`);
      cells.add(y * 64 + x);
    }
  }
  return cells;
}

function frameHash(bundle: V2Bundle): { contentHash: string; rgbaHash: string; frameCount: number } {
  const character = compileV2Bundle(bundle).character;
  const digest = createHash('sha256');
  let frameCount = 0;
  for (const actionId of PRESET_ACTION_IDS) {
    for (const frame of character.frames[actionId].frames) {
      digest.update(frame.rgba);
      frameCount += 1;
    }
  }
  return { contentHash: character.contentHash, rgbaHash: digest.digest('hex'), frameCount };
}

for (const id of ARCHETYPES) {
  test(`${id}: self-contained bundle files, locked schema, closed vocabulary and MIT provenance`, () => {
    const dir = join(ARCHETYPE_ROOT, id);
    assert.deepEqual(readdirSync(dir).sort(), ['LICENSE-MANIFEST.json', 'character.json']);
    const loaded = loadArchetype(id);
    const { bundle, manifest, manifestText, bundleText } = loaded;

    assert.equal(bundle.schemaVersion, 'pxs-gen/2.0');
    assert.equal(bundle.id, id);
    assert.equal(bundle.base, BASE_ID);
    assert.equal(bundle.actionLib, ACTION_LIB_VERSION);
    for (const legacy of ['rig', 'sockets', 'actions', 'clips', 'anchors', 'layers']) {
      assert.equal(Object.hasOwn(bundle, legacy), false, `legacy field ${legacy}`);
    }

    const bodySet = new Set<string>(BODY_SLOTS);
    const equipmentSet = new Set<string>(EQUIPMENT_SLOTS);
    for (const slot of BODY_SLOTS) assert.ok(bundle.parts[slot], `explicit body slot ${slot}`);
    for (const slot of Object.keys(bundle.parts)) {
      assert.ok(bodySet.has(slot) || equipmentSet.has(slot), `closed part slot ${slot}`);
    }
    for (const slot of Object.keys(bundle.equipment)) {
      assert.ok(equipmentSet.has(slot), `closed equipment slot ${slot}`);
    }
    const partIds = new Set<string>();
    for (const [slot, part] of Object.entries(bundle.parts)) {
      assert.ok(part, `part ${slot}`);
      assert.equal(part!.slot, slot, `part ${slot} slot ownership`);
      assert.equal(partIds.has(part!.id), false, `unique part id ${part!.id}`);
      partIds.add(part!.id);
      const rasters: Array<[string, PoseRaster]> = [[`${slot}.default`, part!.raster.default]];
      for (const [pose, raster] of Object.entries(part!.raster.poses ?? {})) {
        assert.ok((POSE_VARIANTS as readonly string[]).includes(pose), `closed pose ${pose}`);
        if (raster) rasters.push([`${slot}.${pose}`, raster]);
      }
      for (const [label, raster] of rasters) {
        assert.ok(raster.grid.length > 0 && raster.grid.length <= 64, `${label} height`);
        const width = raster.grid[0].length;
        assert.ok(width > 0 && width <= 64, `${label} width`);
        for (const line of raster.grid) {
          assert.equal(line.length, width, `${label} rectangular grid`);
          assert.match(line, /^[. #1-6sShHmMwWcCuUtTaAgGoOvVbB]+$/, `${label} raster alphabet`);
        }
        assert.ok(
          Number.isInteger(raster.anchor[0]) && Number.isInteger(raster.anchor[1]) &&
            raster.anchor[0] >= 0 && raster.anchor[0] < width &&
            raster.anchor[1] >= 0 && raster.anchor[1] < raster.grid.length,
          `${label} local anchor`,
        );
      }
    }
    for (const [slot, partId] of Object.entries(bundle.equipment)) {
      const part = bundle.parts[slot as CharacterSlot];
      assert.ok(part && part.id === partId && part.slot === slot, `equipment ${slot} resolves`);
    }
    assert.ok(Object.keys(bundle.palette.ramps).length <= 16, 'ramps <= 16');
    for (const [name, ramp] of Object.entries(bundle.palette.ramps)) {
      assert.ok(ramp.length === 3 || ramp.length === 6, `ramp ${name} length 3 or 6`);
    }
    assert.ok(Object.keys(bundle.parts).length <= 32, 'parts <= 32');

    const validation = validateV2Bundle(bundle);
    assert.deepEqual(validation.issues, [], `${id} validation issues`);
    assert.equal(validation.ok, true);

    for (const label of [bundleText, manifestText]) {
      assert.doesNotMatch(label, /https?:\/\/|data:|file:|\.(?:png|jpe?g|gif|webp|svg|aseprite|bmp|zip)\b/i);
      assert.doesNotMatch(label, /pixelalchemist|ember-knight|moss-ranger|astral-mage|lantern-warden|pro-vanguard/i);
    }

    assert.equal(manifest.schema, 'pxs-gen/license-manifest/1');
    assert.equal(manifest.packId, id);
    assert.equal(manifest.license, 'MIT');
    assert.equal(manifest.provenance, 'original', `${id} provenance`);
    assert.match(manifest.attestation, /authored for the pxs-gen repository/);
    assert.deepEqual(manifest.files.map((entry) => entry.path), ['character.json']);
    for (const entry of manifest.files) {
      assert.equal(entry.sourceKind, 'original', `${id} sourceKind`);
      assert.equal(Object.hasOwn(entry, 'source'), false, `${id} entry omits legacy source key`);
      assert.equal(entry.license, 'MIT', `${id} entry license`);
      assert.ok(typeof entry.author === 'string' && entry.author.length > 0, `${id} author`);
      assert.equal(entry.sha256, createHash('sha256').update(loaded.raw).digest('hex'), `${id} bundle sha256`);
    }
  });

  test(`${id}: compiles all 28 actions deterministically with zero diagnostics`, () => {
    const { bundle } = loadArchetype(id);
    const first = compileV2Bundle(bundle);
    assert.equal(first.validation.ok, true);
    const character = first.character;
    assert.equal(character.canvas, 64);
    assert.equal(character.groundY, 50);
    assert.deepEqual(Object.keys(character.frames), [...PRESET_ACTION_IDS]);
    assert.equal(Object.keys(character.frames).length, 28);

    for (const actionId of PRESET_ACTION_IDS) {
      const expectedFrames = ACTION_LIBRARY[actionId].frames.length;
      const frames = character.frames[actionId].frames;
      assert.equal(frames.length, expectedFrames, `${id}/${actionId} frame count`);
      for (const frame of frames) {
        assert.equal(frame.width, 64);
        assert.equal(frame.height, 64);
        assert.equal(frame.rgba.length, 64 * 64 * 4);
        for (let offset = 3; offset < frame.rgba.length; offset += 4) {
          assert.ok(frame.rgba[offset] === 0 || frame.rgba[offset] === 255);
        }
      }
    }

    assert.deepEqual(
      character.diagnostics.filter((entry) => entry.severity === 'error'),
      [],
      `${id} zero error diagnostics`,
    );
    assert.equal(
      character.diagnostics.filter((entry) => entry.code === 'POSE_MISSING').length,
      0,
      `${id} zero POSE_MISSING warnings`,
    );
    assert.equal(
      character.diagnostics.filter((entry) => entry.code === 'EDGE_OVERFLOW').length,
      0,
      `${id} overflow frames`,
    );

    const second = compileV2Bundle(bundle).character;
    assert.equal(second.contentHash, character.contentHash, `${id} contentHash deterministic`);
    const firstHash = frameHash(bundle);
    const secondHash = frameHash(bundle);
    assert.equal(firstHash.rgbaHash, secondHash.rgbaHash, `${id} RGBA deterministic`);
    assert.equal(firstHash.frameCount, PRESET_ACTION_IDS.reduce(
      (sum, actionId) => sum + ACTION_LIBRARY[actionId].frames.length,
      0,
    ));
    for (const actionId of PRESET_ACTION_IDS) {
      const a = character.frames[actionId].frames;
      const b = second.frames[actionId].frames;
      assert.equal(a.length, b.length);
      a.forEach((frame, index) => {
        assert.deepEqual(frame.rgba, b[index]!.rgba, `${id}/${actionId}/${index} RGBA repeat`);
      });
    }
  });
}

test('five archetypes declare required equipment directions and differ in at least three slot silhouettes each', () => {
  const bundles = new Map<Archetype, V2Bundle>();
  for (const id of ARCHETYPES) bundles.set(id, loadArchetype(id).bundle);

  for (const id of ARCHETYPES) {
    const bundle = bundles.get(id)!;
    const equipped = new Set(Object.keys(bundle.equipment));
    for (const slot of REQUIRED_EQUIPMENT[id]) {
      assert.ok(equipped.has(slot), `${id} equips required slot ${slot}`);
    }
    for (const slot of FORBIDDEN_EQUIPMENT[id]) {
      assert.equal(equipped.has(slot), false, `${id} omits ${slot}`);
    }

    const differing = EQUIPMENT_SLOTS.filter((slot) => {
      if (!equipped.has(slot)) return false;
      const mask = slotMask(bundle, slot);
      if (mask.size === 0) return false;
      return ARCHETYPES.every((other) => {
        if (other === id) return true;
        const otherBundle = bundles.get(other)!;
        const otherPart = otherBundle.parts[slot];
        if (!otherPart || otherBundle.equipment[slot] !== otherPart.id) return true;
        const otherMask = slotMask(otherBundle, slot);
        return otherMask.size !== mask.size || [...mask].some((cell) => !otherMask.has(cell));
      });
    });
    assert.ok(differing.length >= 3, `${id} has ${differing.length} silhouette-differing equipment slots`);
  }
});

test('five archetypes compile to pairwise-distinct idle silhouettes and palettes', () => {
  const masks = new Map<Archetype, Set<number>>();
  const palettes = new Map<Archetype, string>();
  for (const id of ARCHETYPES) {
    const bundle = loadArchetype(id).bundle;
    const character = compileV2Bundle(bundle).character;
    const rgba = character.frames.idle.frames[0]!.rgba;
    const silhouette = new Set<number>();
    for (let index = 0; index < 64 * 64; index += 1) {
      if (rgba[index * 4 + 3] !== 0) silhouette.add(index);
    }
    assert.ok(silhouette.size > 0, `${id} non-empty silhouette`);
    masks.set(id, silhouette);
    palettes.set(id, JSON.stringify(bundle.palette));
  }
  assert.equal(new Set(palettes.values()).size, ARCHETYPES.length, 'palettes are distinct');

  for (let i = 0; i < ARCHETYPES.length; i += 1) {
    for (let j = i + 1; j < ARCHETYPES.length; j += 1) {
      const a = masks.get(ARCHETYPES[i]!)!;
      const b = masks.get(ARCHETYPES[j]!)!;
      let delta = 0;
      for (const cell of a) if (!b.has(cell)) delta += 1;
      for (const cell of b) if (!a.has(cell)) delta += 1;
      assert.ok(
        delta >= 16,
        `${ARCHETYPES[i]} vs ${ARCHETYPES[j]} silhouette delta ${delta} >= 16`,
      );
    }
  }
});

const SLOT_LAYER = {
  head: 'head', torso: 'torso', bust: 'bust', arms: 'arms', legs: 'legs',
  hair: 'head', helmet: 'head', chest: 'torso', arms_gear: 'arms', legs_gear: 'legs',
  cape: 'cape', weapon: 'weapon', offhand: 'offhand',
} as const;

const AUTHORED_BUNDLES = [
  { id: 'starter-humanoid', dir: resolve(ARCHETYPE_ROOT, '../../fixtures/starter-humanoid') },
  { id: 'knight', dir: join(ARCHETYPE_ROOT, 'knight') },
  { id: 'mage', dir: join(ARCHETYPE_ROOT, 'mage') },
  { id: 'rogue', dir: join(ARCHETYPE_ROOT, 'rogue') },
  { id: 'engineer', dir: join(ARCHETYPE_ROOT, 'engineer') },
  { id: 'archer', dir: join(ARCHETYPE_ROOT, 'archer') },
] as const;

const LETTER_MATERIALS: Readonly<Record<string, string>> = {
  s: 'skin', S: 'skin', h: 'hair', H: 'hair', m: 'metal', M: 'metal',
  w: 'wood', W: 'wood', c: 'cloth', C: 'cloth', u: 'under', U: 'under',
  t: 'trim', T: 'trim', a: 'accent', A: 'accent', g: 'gem', G: 'gem',
  o: 'glow', O: 'glow', v: 'vfx', V: 'vfx', b: 'beta', B: 'beta',
};

test('all six authored bundles inherit humanoid-64 body, 6-tone semantic palettes and pose variants', () => {
  for (const { id, dir } of AUTHORED_BUNDLES) {
    const raw = readFileSync(join(dir, 'character.json'));
    const manifest = JSON.parse(readFileSync(join(dir, 'LICENSE-MANIFEST.json'), 'utf8')) as Manifest;
    const bundle = JSON.parse(raw.toString('utf8')) as V2Bundle;
    assert.equal(bundle.id, id);
    assert.equal(bundle.actionLib, ACTION_LIB_VERSION);
    assert.deepEqual(manifest.files.map((entry) => entry.path), ['character.json']);
    assert.equal(manifest.license, 'MIT');
    assert.equal(manifest.files[0]!.license, 'MIT');
    assert.equal(manifest.files[0]!.sha256, createHash('sha256').update(raw).digest('hex'), `${id} manifest sha256`);
    assert.deepEqual(validateV2Bundle(bundle), { ok: true, issues: [] });

    for (const [name, ramp] of Object.entries(bundle.palette.ramps)) {
      assert.equal(ramp.length, 6, `${id} ramp ${name} is 6-tone`);
    }

    const usedLetters = new Set<string>();
    for (const [slot, part] of Object.entries(bundle.parts)) {
      assert.ok(part, `${id} part ${slot}`);
      const body = HUMANOID_64_BASE.bodyParts[slot as keyof typeof HUMANOID_64_BASE.bodyParts];
      if (body) {
        assert.deepEqual(part.raster.default, body.raster.default, `${id} inherits base ${slot} default`);
        assert.deepEqual(part.raster.poses ?? {}, body.raster.poses ?? {}, `${id} inherits base ${slot} poses`);
      }
      const layer = SLOT_LAYER[slot as keyof typeof SLOT_LAYER];
      for (const pose of REQUIRED_LAYER_POSES[layer]) {
        assert.ok(part.raster.poses?.[pose], `${id}/${slot} supplies required pose ${pose}`);
      }
      if (layer === 'head' || layer === 'torso') {
        assert.equal(part.raster.poses, undefined, `${id}/${slot} default-only pose raster`);
      }
      const rasters: PoseRaster[] = [
        part.raster.default,
        ...Object.values(part.raster.poses ?? {}).filter((entry): entry is PoseRaster => entry !== undefined),
      ];
      for (const raster of rasters) {
        for (const row of raster.grid) {
          for (const symbol of row) {
            const material = LETTER_MATERIALS[symbol];
            if (material !== undefined) usedLetters.add(material);
          }
        }
      }
    }
    for (const material of usedLetters) {
      assert.ok(
        bundle.palette.materials && Object.hasOwn(bundle.palette.materials, material),
        `${id} declares palette.materials.${material}`,
      );
    }

    if (id === 'knight') {
      assert.equal(bundle.parts.helmet?.hidesHair, true, 'knight helmet hides hair');
      assert.equal(bundle.parts.hair, undefined, 'knight has no hair part');
      for (const slot of ['helmet', 'chest', 'arms_gear', 'legs_gear', 'cape', 'weapon', 'offhand'] as const) {
        assert.ok(bundle.parts[slot], `knight supplies ${slot}`);
      }
    }
    if (id === 'mage') {
      assert.ok(bundle.parts.hair, 'mage supplies hair');
      assert.equal(bundle.parts.helmet, undefined, 'mage has no helmet');
    }
    if (id === 'rogue' || id === 'archer') {
      assert.ok(bundle.parts.hair, `${id} supplies hair`);
      assert.equal(bundle.parts.helmet, undefined, `${id} has no helmet`);
      assert.ok(bundle.parts.cape, `${id} supplies cape`);
    }
    if (id === 'engineer') {
      assert.equal(bundle.parts.helmet?.hidesHair, true, 'engineer helmet hides hair');
      assert.equal(bundle.parts.hair, undefined, 'engineer has no hair part');
      assert.equal(bundle.parts.cape, undefined, 'engineer has no cape part');
    }
    if (id === 'starter-humanoid') {
      assert.ok(bundle.parts.hair, 'starter supplies hair');
      assert.equal(bundle.parts.helmet, undefined, 'starter has no helmet');
    }
    for (const part of Object.values(bundle.parts)) {
      assert.equal(part?.attackOnly, undefined, `${id} has no attackOnly weapon`);
    }
  }
});

test('all six authored bundles compile with zero diagnostics and >=2 unique frame hashes per action', () => {
  for (const { id, dir } of AUTHORED_BUNDLES) {
    const bundle = JSON.parse(readFileSync(join(dir, 'character.json'), 'utf8')) as V2Bundle;
    const character = compileV2Bundle(bundle).character;
    assert.deepEqual(
      character.diagnostics.filter((entry) => entry.severity === 'error'),
      [],
      `${id} zero error diagnostics`,
    );
    assert.equal(
      character.diagnostics.filter((entry) => entry.code === 'POSE_MISSING').length,
      0,
      `${id} zero POSE_MISSING warnings`,
    );
    for (const actionId of PRESET_ACTION_IDS) {
      const hashes = new Set(
        character.frames[actionId].frames.map((frame) => hashBytes(frame.rgba)),
      );
      assert.ok(hashes.size >= 2, `${id}/${actionId} uniqueFrameHashes ${hashes.size} >= 2`);
    }
  }
});

test('all six authored bundles have pairwise-distinct idle frame 0 hashes', () => {
  const hashes = new Map<string, string>();
  for (const { id, dir } of AUTHORED_BUNDLES) {
    const bundle = JSON.parse(readFileSync(join(dir, 'character.json'), 'utf8')) as V2Bundle;
    const character = compileV2Bundle(bundle).character;
    hashes.set(id, hashBytes(character.frames.idle.frames[0]!.rgba));
  }
  const values = [...hashes.values()];
  assert.equal(new Set(values).size, AUTHORED_BUNDLES.length, 'idle frame 0 hashes are pairwise distinct');
  for (const value of values) assert.match(value, /^[0-9a-f]{16}$/);
});
