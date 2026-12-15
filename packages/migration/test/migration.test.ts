/**
 * Synthetic migration parity and opaque matter contract.
 *
 * Golden RGBA and legacy-format inputs come only from the committed original
 * synthetic fixtures under `fixtures/synthetic`; these tests never read a local
 * legacy source tree.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { compilePixelCharacter } from '@pxs-gen/pixel';
import type { PixelCharacter } from '@pxs-gen/pixel';
import { resolveActionId, validateBundle } from '@pxs-gen/protocol';
import type { CharacterBundle, Pxs2DRepresentation, PxsShading2DExtension } from '@pxs-gen/protocol';

import {
  importPxsDocument,
  migrateLegacyCharacter,
  type LegacyCharacterInput,
  type LegacyLayerGroup,
  type LegacyLayerTransform,
} from '../src/migrate.ts';
import { loadGolden, type GoldenMeta } from '../src/legacy.ts';
import { legacyInputFor, loadLegacyAssets } from './legacy-assets.ts';
import { decodePng } from './png.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const SYNTHETIC_ROOT = resolve(HERE, '../fixtures/synthetic');
const LEGACY_ROOT = join(SYNTHETIC_ROOT, 'legacy');
const RECIPES = ['ember_scout', 'titan_golem', 'sticker_sprite', 'selout_dryad'];
const assets = loadLegacyAssets(LEGACY_ROOT);

function sha256Rgba(rgba: Uint8ClampedArray): string {
  return createHash('sha256').update(Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength)).digest('hex');
}

function goldenFrame(
  sheet: { width: number; height: number; rgba: Uint8ClampedArray },
  meta: GoldenMeta,
  row: number,
  column: number,
  width: number,
  height: number,
): Uint8ClampedArray {
  assert.ok(Number.isInteger(row) && row >= 0, `golden row ${row}`);
  assert.ok(Number.isInteger(column) && column >= 0, `golden column ${column}`);
  assert.ok(width > 0 && height > 0, `golden frame size ${width}x${height}`);
  assert.ok((row + 1) * height <= meta.sheetHeight, `golden row ${row} exceeds meta sheet height`);
  assert.ok((column + 1) * width <= meta.sheetWidth, `golden column ${column} exceeds meta sheet width`);
  assert.ok((row + 1) * height <= sheet.height, `golden row ${row} exceeds decoded sheet height`);
  assert.ok((column + 1) * width <= sheet.width, `golden column ${column} exceeds decoded sheet width`);
  const out = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    const src = ((row * height + y) * sheet.width + column * width) * 4;
    out.set(sheet.rgba.subarray(src, src + width * 4), y * width * 4);
  }
  return out;
}

function pixelAt(frame: { width: number; rgba: Uint8ClampedArray }, x: number, y: number): number[] {
  const offset = (y * frame.width + x) * 4;
  return Array.from(frame.rgba.subarray(offset, offset + 4));
}

function hasColor(rgba: Uint8ClampedArray, color: readonly number[]): boolean {
  for (let index = 0; index < rgba.length; index += 4) {
    if (
      rgba[index] === color[0] &&
      rgba[index + 1] === color[1] &&
      rgba[index + 2] === color[2] &&
      rgba[index + 3] === color[3]
    ) {
      return true;
    }
  }
  return false;
}

function frameHashes(character: PixelCharacter): string {
  const hash = createHash('sha256');
  for (const actionId of Object.keys(character.frames).sort()) {
    for (const frame of character.frames[actionId]) hash.update(frame.rgba);
  }
  return hash.digest('hex');
}

function shadingOf(bundle: CharacterBundle): PxsShading2DExtension | undefined {
  return bundle.palette.extensions?.['pxs.shading2d'] as PxsShading2DExtension | undefined;
}

for (const recipeId of RECIPES) {
  test(`${recipeId} matches synthetic golden RGBA and frame metadata`, () => {
    const fixture = loadGolden(recipeId);
    const { meta } = fixture;
    assert.equal(meta.recipeId, recipeId);
    assert.equal(meta.legacyRevision, 'synthetic-original');
    assert.equal(meta.legacyDirty, false);
    const sheet = decodePng(readFileSync(fixture.goldenPath));
    assert.equal(sheet.width, meta.sheetWidth);
    assert.equal(sheet.height, meta.sheetHeight);
    assert.ok(meta.sourceFiles.length > 0);
    for (const source of meta.sourceFiles) {
      assert.ok(!source.path.includes('pixelalchemist'), `${recipeId} source path is synthetic`);
      const digest = createHash('sha256').update(readFileSync(join(SYNTHETIC_ROOT, source.path))).digest('hex');
      assert.equal(digest, source.sha256, `${recipeId} source ${source.path} hash`);
    }

    const { bundle } = migrateLegacyCharacter(legacyInputFor(assets, recipeId));
    const validation = validateBundle(bundle);
    assert.equal(validation.ok, true, JSON.stringify(validation.issues));
    assert.equal(shadingOf(bundle)?.defaultOutlineStyle, meta.outlineStyle);
    const compiled = compilePixelCharacter(bundle);
    assert.equal(compiled.styleId, meta.outlineStyle);

    const resolvedIds = new Set<string>();
    for (const animation of meta.animations) {
      const resolved = resolveActionId(bundle, animation.id);
      const actionId = resolved?.actionId ?? animation.id;
      resolvedIds.add(actionId);
      const frames = compiled.frames[actionId];
      assert.ok(frames, `${recipeId} compiled action ${actionId}`);
      assert.equal(frames.length, animation.frames.length, `${recipeId} ${animation.id} frame count`);
      for (const [index, golden] of animation.frames.entries()) {
        const frame = frames[index];
        assert.equal(frame.width, golden.width);
        assert.equal(frame.height, golden.height);
        assert.equal(frame.durationMs, golden.durationMs);
        const expected = goldenFrame(sheet, meta, animation.row, index, golden.width, golden.height);
        assert.equal(sha256Rgba(expected), golden.rgbaSha256);
        assert.equal(sha256Rgba(frame.rgba), golden.rgbaSha256, `${recipeId} ${animation.id} frame ${index}`);
        assert.deepEqual(frame.rgba, expected);
      }
    }
    assert.deepEqual([...resolvedIds].sort(), Object.keys(compiled.frames).sort());
  });
}

test('attackOnly weapon migrates to an attack-tag visibility predicate and draws only on attack poses', () => {
  const { bundle } = migrateLegacyCharacter(legacyInputFor(assets, 'ember_scout'));
  const weapon = bundle.parts.weapon_scout;
  assert.ok(weapon);
  assert.deepEqual(weapon.visibility, { whenActionTags: ['attack'], poseNotIn: ['default'] });
  assert.deepEqual(weapon.actionOverrides, { attack: 'attack_scout_override' });
  assert.deepEqual(resolveActionId(bundle, 'attack'), {
    actionId: 'attack_scout_override',
    tier: 'part_override',
    source: 'weapon_scout',
  });
  const compiled = compilePixelCharacter(bundle);
  const weaponDark = [60, 65, 75, 255];
  assert.equal(hasColor(compiled.frames.idle[0].rgba, weaponDark), false, 'default pose hides the attackOnly weapon');
  assert.equal(hasColor(compiled.frames.attack_scout_override[0].rgba, weaponDark), true, 'attack slash pose shows it');
});

test('hidesHair migrates to hidesSlots and is load-bearing', () => {
  const input = legacyInputFor(assets, 'ember_scout');
  const { bundle } = migrateLegacyCharacter(input);
  const helmet = bundle.parts.helm_scout;
  assert.ok(helmet);
  assert.deepEqual(helmet.hidesSlots, ['hair']);
  const hairDark = [40, 50, 140, 255];
  const baseline = compilePixelCharacter(bundle);
  assert.equal(hasColor(baseline.frames.idle[0].rgba, hairDark), false, 'equipped hiding helmet suppresses hair');
  const before = frameHashes(baseline);

  const unbounded = structuredClone(bundle);
  const unboundHelmet = unbounded.parts.helm_scout;
  assert.ok(unboundHelmet);
  delete unboundHelmet.hidesSlots;
  const afterCharacter = compilePixelCharacter(unbounded);
  assert.equal(hasColor(afterCharacter.frames.idle[0].rgba, hairDark), true, 'removing hidesSlots reveals hair');
  assert.notEqual(frameHashes(afterCharacter), before, 'removing hidesSlots must change frames');
});

test('weapon animationOverrides and legacy naming fan-out log explicit routes exactly once', () => {
  const { bundle, log } = migrateLegacyCharacter(legacyInputFor(assets, 'ember_scout'));
  assert.deepEqual(
    log.find((entry) => entry.logicalId === 'attack'),
    { logicalId: 'attack', actionId: 'attack_scout_override', reason: 'weapon_animation_override' },
  );
  const expansions = log.filter(
    (entry) => entry.reason === 'attack_fanout' || entry.reason === 'guard_fanout' || entry.reason === 'parry_fanout',
  );
  assert.deepEqual(
    expansions.map((entry) => entry.logicalId).sort(),
    ['attack_blade_1', 'attack_blade_2', 'guard', 'parry_recoil'],
  );
  for (const entry of expansions) {
    assert.equal(log.filter((candidate) => candidate.logicalId === entry.logicalId).length, 1);
  }
  assert.deepEqual(
    log.find((entry) => entry.logicalId === 'guard'),
    { logicalId: 'guard', actionId: 'guard', reason: 'guard_fanout' },
  );
  assert.deepEqual(
    log.find((entry) => entry.logicalId === 'parry_recoil'),
    { logicalId: 'parry_recoil', actionId: 'parry_recoil', reason: 'parry_fanout' },
  );
  assert.equal(log.some((entry) => entry.logicalId === 'idle' || entry.logicalId === 'hit'), false);
  assert.equal(bundle.actions.attack_blade_1 !== undefined, true);
  assert.equal(bundle.actionMap, undefined);
});

test('unarmed attack falls back through actionMap and logs weapon_class_fallback', () => {
  const { bundle, log } = migrateLegacyCharacter(legacyInputFor(assets, 'titan_golem'));
  assert.deepEqual(bundle.actionMap, { attack: 'attack_unarmed' });
  assert.deepEqual(
    log.find((entry) => entry.logicalId === 'attack'),
    { logicalId: 'attack', actionId: 'attack_unarmed', reason: 'weapon_class_fallback' },
  );
  assert.deepEqual(resolveActionId(bundle, 'attack'), {
    actionId: 'attack_unarmed',
    tier: 'action_map',
    source: 'actionMap',
  });
  assert.equal(log.some((entry) => entry.logicalId === 'guard' && entry.reason === 'guard_fanout'), true);
  assert.equal(log.some((entry) => entry.logicalId === 'parry_recoil' && entry.reason === 'parry_fanout'), true);
});

test('large rig selects large anchors and rounds dy in pixel space under motionScale 1.5', () => {
  const { bundle } = migrateLegacyCharacter(legacyInputFor(assets, 'titan_golem'));
  assert.equal(bundle.rig.referenceHeight, 2);
  assert.equal(bundle.rig.motionScale, 1.5);
  assert.deepEqual(bundle.rig.sockets.head.pivot, [0, 29, 0]);
  assert.deepEqual(bundle.rig.sockets.torso.pivot, [0, 20, 0]);
  assert.deepEqual(bundle.rig.sockets.legs.pivot, [0, 10, 0]);
  assert.deepEqual(bundle.rig.sockets.chest.pivot, [0, 20, 0]);
  const idle = bundle.clips.idle.frames;
  assert.deepEqual(idle[0].sockets.torso.translate, [4 / 3, 2 / 3, 0]);
  assert.equal(idle[0].sockets.torso.pose, 'lean');
  const hiddenTranslate = idle[1].sockets.torso.translate;
  assert.ok(hiddenTranslate);
  assert.ok(hiddenTranslate.every((value) => value === 0));
  assert.equal(idle[1].sockets.torso.hidden, true);
  assert.deepEqual(bundle.clips.attack_unarmed.frames[0].sockets.torso.translate, [4 / 3, 2 / 3, 0]);
});

test('bust inherits torso transform and visibility, while explicit bust keeps its variant and falls back on missing deltas', () => {
  const { bundle } = migrateLegacyCharacter(legacyInputFor(assets, 'ember_scout'));
  const idle = bundle.clips.idle.frames;
  assert.deepEqual(idle[0].sockets.bust.translate, [1, 1, 0], 'absent bust entry inherits torso dx/dy');
  assert.equal(idle[0].sockets.bust.pose, 'lean', 'absent bust entry inherits torso variant');
  assert.equal(idle[1].sockets.bust.hidden, true, 'absent bust entry inherits torso hidden');

  const attack = bundle.clips.attack_scout_override.frames[0].sockets;
  assert.deepEqual(attack.torso.translate, [2, 2, 0]);
  assert.deepEqual(attack.bust.translate, [2, 2, 0], 'explicit bust missing dx/dy falls back to torso deltas');
  assert.equal(attack.bust.pose, 'strike', 'explicit bust keeps its own variant');
  assert.equal(attack.weapon.pose, 'slash');
  assert.equal(attack.vfx.partOverride, 'spark_scout');
});

test('sticker_unified resolves style and keeps internal seams uninked', () => {
  const { bundle } = migrateLegacyCharacter(legacyInputFor(assets, 'sticker_sprite'));
  assert.equal(shadingOf(bundle)?.defaultOutlineStyle, 'sticker_unified');
  const compiled = compilePixelCharacter(bundle);
  assert.equal(compiled.styleId, 'sticker_unified');
  const frame = compiled.frames.idle[0];
  assert.deepEqual(pixelAt(frame, 7, 4), [180, 120, 110, 255], 'shade 1 skin cell');
  assert.deepEqual(pixelAt(frame, 8, 4), [180, 120, 110, 255]);
  assert.deepEqual(pixelAt(frame, 7, 5), [220, 170, 150, 255], 'adjacent lower row keeps its material');
  assert.deepEqual(pixelAt(frame, 6, 4), [8, 8, 12, 255], 'outer silhouette is inked once');
  assert.deepEqual(pixelAt(frame, 7, 6), [8, 8, 12, 255]);
});

test('sel_out_unified resolves from palette preset, tints contour, and override wins', () => {
  const input = legacyInputFor(assets, 'selout_dryad');
  const { bundle } = migrateLegacyCharacter(input);
  assert.equal(shadingOf(bundle)?.defaultOutlineStyle, 'sel_out_unified');
  const compiled = compilePixelCharacter(bundle);
  assert.equal(compiled.styleId, 'sel_out_unified');
  const frame = compiled.frames.idle[0];
  assert.deepEqual(pixelAt(frame, 7, 4), [200, 100, 50, 255], 'shade 1 skin cell');
  assert.deepEqual(pixelAt(frame, 6, 4), [70, 36, 23, 255], 'outline mixes ramp deep with ink');
  assert.notDeepEqual(pixelAt(frame, 6, 4), [10, 10, 10, 255]);

  const overridden = migrateLegacyCharacter({ ...input, outlineStyleOverride: 'classic_ink' });
  assert.equal(shadingOf(overridden.bundle)?.defaultOutlineStyle, 'classic_ink');
  const classic = compilePixelCharacter(overridden.bundle);
  assert.equal(classic.styleId, 'classic_ink');
  assert.deepEqual(pixelAt(classic.frames.idle[0], 6, 4), [10, 10, 10, 255], 'classic ink uses the ink color');
});

test('legacy part matter and PXS part matter pass through opaquely', () => {
  const input = legacyInputFor(assets, 'ember_scout');
  const migrated = migrateLegacyCharacter(input);
  const sourceMatter = input.parts.torso_scout.matter;
  const migratedMatter = migrated.bundle.parts.torso_scout.extensions?.['pxs.matter'];
  assert.deepEqual(migratedMatter, sourceMatter);

  const matter = { bySlot: { skin: 'synthetic_carbon', metal: 'synthetic_iron' }, note: ['opaque', 1, true] };
  const imported = importPxsDocument({
    format: 'pxs',
    version: 2,
    id: 'synthetic_matter_part',
    name: 'Synthetic Matter Part',
    kind: 'part',
    category: 'body_head',
    anchor: { x: 0, y: 0 },
    grid: ['1'],
    matter,
  });
  assert.equal(imported.kind, 'part');
  assert.ok(imported.part);
  assert.deepEqual(imported.extensions['pxs.matter'], matter);
  assert.deepEqual(imported.part.extensions?.['pxs.matter'], matter);
});

test('synthetic prop matter is byte-equivalent and stays out of character parts', () => {
  const doc = JSON.parse(
    readFileSync(join(SYNTHETIC_ROOT, 'pxs', 'prop_crate_synthetic.pxs.json'), 'utf8'),
  ) as Record<string, unknown>;
  const sourceMatter = doc.matter;
  const result = importPxsDocument(doc);
  assert.equal(result.kind, 'prop');
  assert.equal(result.part, null);
  const sha = (value: unknown): string =>
    createHash('sha256').update(Buffer.from(JSON.stringify(value), 'utf8')).digest('hex');
  assert.equal(sha(result.extensions['pxs.matter']), sha(sourceMatter));
  assert.equal(JSON.stringify(result.extensions['pxs.matter']), JSON.stringify(sourceMatter));
  assert.equal(result.part, null, 'a prop never enters a character bundle');
});

test('hideEquipment keeps legacy VFX while hiding equipment', () => {
  const input: LegacyCharacterInput = {
    recipe: {
      id: 'synth_hide',
      name: 'Synthetic Hide Equipment',
      paletteId: 'synth_palette',
      cellWidth: 16,
      cellHeight: 24,
      groundY: 20,
      body: { head: 'head_synth' },
      equipment: { chest: 'chest_synth' },
      animations: ['idle'],
    },
    palette: {
      id: 'synth_palette',
      name: 'Synthetic Palette',
      ink: [5, 6, 7, 255],
      slots: {
        skin: { dark: [101, 1, 1, 255], mid: [151, 1, 1, 255], light: [201, 1, 1, 255] },
        armor: { dark: [2, 102, 2, 255], mid: [2, 152, 2, 255], light: [2, 202, 2, 255] },
        vfx: { dark: [3, 3, 103, 255], mid: [3, 3, 153, 255], light: [3, 3, 203, 255] },
      },
    },
    parts: {
      head_synth: {
        id: 'head_synth',
        name: 'Head',
        category: 'body_head',
        role: 'body',
        anchor: { x: 1, y: 1 },
        grid: ['1'],
      },
      chest_synth: {
        id: 'chest_synth',
        name: 'Chest',
        category: 'equip_chest',
        role: 'equipment',
        anchor: { x: 0, y: 0 },
        grid: ['1'],
      },
      fx_synth: {
        id: 'fx_synth',
        name: 'Fx',
        category: 'vfx',
        role: 'vfx',
        anchor: { x: 0, y: 0 },
        grid: ['v'],
      },
    },
    animations: {
      idle: {
        id: 'idle',
        name: 'Idle',
        loop: true,
        frames: [{ durationMs: 100, layers: { vfx: { partOverride: 'fx_synth' } } }],
      },
    },
  };
  const { bundle } = migrateLegacyCharacter(input);
  assert.equal(bundle.rig.slots.vfx.group, 'body');
  const skin = [101, 1, 1, 255];
  const armor = [2, 102, 2, 255];
  const vfx = [3, 3, 103, 255];
  const normal = compilePixelCharacter(bundle).frames.idle[0];
  assert.ok(hasColor(normal.rgba, skin));
  assert.ok(hasColor(normal.rgba, armor));
  assert.ok(hasColor(normal.rgba, vfx));
  const hidden = compilePixelCharacter(bundle, { hideEquipment: true }).frames.idle[0];
  assert.ok(hasColor(hidden.rgba, skin));
  assert.ok(hasColor(hidden.rgba, vfx));
  assert.equal(hasColor(hidden.rgba, armor), false);
});

test('unsupported legacy layer groups reject partOverride instead of silently dropping it', () => {
  const base: LegacyCharacterInput = {
    recipe: {
      id: 'synth_unsupported_override',
      name: 'Synthetic Unsupported Override',
      paletteId: 'pal_unsupported_override',
      cellWidth: 16,
      cellHeight: 24,
      groundY: 20,
      body: { head: 'head_base' },
      equipment: { hair: 'hair_base' },
      animations: ['idle'],
    },
    palette: {
      id: 'pal_unsupported_override',
      name: 'Synthetic Unsupported Override Palette',
      ink: [12, 12, 12, 255],
      slots: {},
    },
    parts: {
      head_base: {
        id: 'head_base',
        name: 'Base Head',
        category: 'body_head',
        role: 'body',
        anchor: { x: 0, y: 0 },
        grid: ['1'],
      },
      hair_base: {
        id: 'hair_base',
        name: 'Base Hair',
        category: 'equip_hair',
        role: 'equipment',
        anchor: { x: 0, y: 0 },
        grid: ['f'],
      },
      swap_part: {
        id: 'swap_part',
        name: 'Swap Part',
        category: 'body_head',
        role: 'body',
        anchor: { x: 0, y: 0 },
        grid: ['1'],
      },
    },
    animations: {
      idle: { id: 'idle', name: 'Idle', loop: true, frames: [{ durationMs: 100, layers: {} }] },
    },
  };

  for (const group of ['cape', 'torso', 'bust', 'head', 'arms'] as const) {
    const input = structuredClone(base);
    const layers: Partial<Record<LegacyLayerGroup, LegacyLayerTransform>> = {};
    layers[group] = { partOverride: 'swap_part' };
    input.animations.idle.frames[0].layers = layers;
    assert.throws(
      () => migrateLegacyCharacter(input),
      new RegExp(`layer group '${group}' does not support partOverride`),
    );
  }

  const nullOverride = structuredClone(base);
  nullOverride.animations.idle.frames[0].layers = { head: { partOverride: null } };
  assert.throws(
    () => migrateLegacyCharacter(nullOverride),
    /layer group 'head' does not support partOverride/,
  );
});

test('legacy supported partOverride groups keep explicit socket behavior', () => {
  const input: LegacyCharacterInput = {
    recipe: {
      id: 'synth_supported_override',
      name: 'Synthetic Supported Override',
      paletteId: 'pal_supported_override',
      cellWidth: 16,
      cellHeight: 24,
      groundY: 20,
      body: { legs: 'legs_base' },
      equipment: { weapon: 'weapon_base', offhand: 'offhand_base' },
      animations: ['idle'],
    },
    palette: {
      id: 'pal_supported_override',
      name: 'Synthetic Supported Override Palette',
      ink: [12, 12, 12, 255],
      slots: {
        skin: { dark: [140, 20, 20, 255], mid: [190, 60, 60, 255], light: [230, 120, 120, 255] },
        metal: { dark: [70, 70, 80, 255], mid: [120, 120, 130, 255], light: [180, 180, 190, 255] },
        wood: { dark: [80, 55, 30, 255], mid: [125, 90, 50, 255], light: [180, 140, 85, 255] },
        vfx: { dark: [20, 120, 140, 255], mid: [40, 190, 210, 255], light: [130, 240, 250, 255] },
      },
    },
    parts: {
      legs_base: {
        id: 'legs_base',
        name: 'Base Legs',
        category: 'body_legs',
        role: 'body',
        anchor: { x: 0, y: 0 },
        grid: ['1'],
      },
      legs_alt: {
        id: 'legs_alt',
        name: 'Alt Legs',
        category: 'body_legs',
        role: 'body',
        anchor: { x: 0, y: 0 },
        grid: ['1'],
      },
      weapon_base: {
        id: 'weapon_base',
        name: 'Base Weapon',
        category: 'equip_weapon',
        role: 'equipment',
        weaponClass: 'blade',
        anchor: { x: 0, y: 0 },
        grid: ['1'],
      },
      weapon_alt: {
        id: 'weapon_alt',
        name: 'Alt Weapon',
        category: 'equip_weapon',
        role: 'equipment',
        weaponClass: 'blade',
        anchor: { x: 0, y: 0 },
        grid: ['1'],
      },
      offhand_base: {
        id: 'offhand_base',
        name: 'Base Offhand',
        category: 'equip_offhand',
        role: 'equipment',
        anchor: { x: 0, y: 0 },
        grid: ['1'],
      },
      offhand_alt: {
        id: 'offhand_alt',
        name: 'Alt Offhand',
        category: 'equip_offhand',
        role: 'equipment',
        anchor: { x: 0, y: 0 },
        grid: ['1'],
      },
      vfx_alt: {
        id: 'vfx_alt',
        name: 'Alt VFX',
        category: 'vfx',
        role: 'vfx',
        anchor: { x: 0, y: 0 },
        grid: ['1'],
      },
    },
    animations: {
      idle: {
        id: 'idle',
        name: 'Idle',
        loop: true,
        frames: [
          {
            durationMs: 100,
            layers: {
              legs: { partOverride: 'legs_alt' },
              weapon: { partOverride: 'weapon_alt' },
              offhand: { partOverride: 'offhand_alt' },
              vfx: { partOverride: 'vfx_alt' },
            },
          },
        ],
      },
    },
  };
  const { bundle } = migrateLegacyCharacter(input);
  const validation = validateBundle(bundle);
  assert.equal(validation.ok, true, JSON.stringify(validation.issues));
  const sockets = bundle.clips.idle.frames[0].sockets;
  assert.equal(sockets.legs.hidden, true);
  assert.equal(sockets.legs_override.partOverride, 'legs_alt');
  assert.equal(sockets.weapon.partOverride, 'weapon_alt');
  assert.equal(sockets.offhand.partOverride, 'offhand_alt');
  assert.equal(sockets.vfx.partOverride, 'vfx_alt');
  assert.equal(bundle.parts.legs_alt.slot, 'legs_override');
  assert.equal(bundle.parts.weapon_alt.slot, 'weapon');
  assert.equal(bundle.parts.offhand_alt.slot, 'offhand');
  assert.equal(bundle.parts.vfx_alt.slot, 'vfx');
  assert.ok(compilePixelCharacter(bundle).frames.idle);
});

test('non-weapon part animationOverrides reject instead of being dropped or masked by the weapon', () => {
  const input: LegacyCharacterInput = {
    recipe: {
      id: 'synth_nonweapon_animation_override',
      name: 'Synthetic Non-Weapon Animation Override',
      paletteId: 'pal_nonweapon_animation_override',
      cellWidth: 16,
      cellHeight: 24,
      groundY: 20,
      body: { head: 'head_overrides' },
      equipment: { chest: 'chest_overrides', weapon: 'weapon_overrides' },
      animations: ['idle', 'attack'],
    },
    palette: {
      id: 'pal_nonweapon_animation_override',
      name: 'Synthetic Non-Weapon Animation Override Palette',
      ink: [10, 10, 10, 255],
      slots: {
        skin: { dark: [180, 120, 100, 255], mid: [220, 170, 150, 255], light: [250, 220, 200, 255] },
        armor: { dark: [60, 90, 110, 255], mid: [100, 140, 170, 255], light: [160, 200, 230, 255] },
        metal: { dark: [70, 70, 80, 255], mid: [120, 120, 130, 255], light: [180, 180, 190, 255] },
      },
    },
    parts: {
      head_overrides: {
        id: 'head_overrides',
        name: 'Override Head',
        category: 'body_head',
        role: 'body',
        anchor: { x: 0, y: 0 },
        grid: ['1'],
      },
      chest_overrides: {
        id: 'chest_overrides',
        name: 'Override Chest',
        category: 'equip_chest',
        role: 'equipment',
        animationOverrides: { idle: 'idle_armor', attack: 'attack_armor' },
        anchor: { x: 0, y: 0 },
        grid: ['1'],
      },
      weapon_overrides: {
        id: 'weapon_overrides',
        name: 'Override Weapon',
        category: 'equip_weapon',
        role: 'equipment',
        weaponClass: 'blade',
        animationOverrides: { attack: 'attack_weapon' },
        anchor: { x: 0, y: 0 },
        grid: ['1'],
      },
    },
    animations: {
      idle: { id: 'idle', name: 'Idle', loop: true, frames: [{ durationMs: 100, layers: {} }] },
      idle_armor: { id: 'idle_armor', name: 'Idle Armor', loop: true, frames: [{ durationMs: 120, layers: {} }] },
      attack: { id: 'attack', name: 'Attack', loop: false, frames: [{ durationMs: 80, layers: {} }] },
      attack_weapon: {
        id: 'attack_weapon',
        name: 'Attack Weapon',
        loop: false,
        frames: [{ durationMs: 90, layers: {} }],
      },
      attack_armor: {
        id: 'attack_armor',
        name: 'Attack Armor',
        loop: false,
        frames: [{ durationMs: 70, layers: {} }],
      },
    },
  };
  assert.throws(
    () => migrateLegacyCharacter(input),
    /Legacy part 'chest_overrides' declares animationOverrides; legacy only applies animationOverrides to the equipped weapon/,
  );
});

test('legs_override parts keep legacy unsquared corners while base legs stay square', () => {
  const input: LegacyCharacterInput = {
    recipe: {
      id: 'synth_legs_override_corners',
      name: 'Synthetic Legs Override Corners',
      paletteId: 'pal_legs_override_corners',
      cellWidth: 16,
      cellHeight: 24,
      groundY: 20,
      body: { legs: 'legs_base_corners' },
      equipment: {},
      animations: ['idle'],
    },
    palette: {
      id: 'pal_legs_override_corners',
      name: 'Synthetic Legs Override Corners Palette',
      ink: [8, 8, 12, 255],
      slots: {
        skin: { dark: [180, 120, 110, 255], mid: [220, 170, 150, 255], light: [250, 215, 195, 255] },
      },
    },
    parts: {
      legs_base_corners: {
        id: 'legs_base_corners',
        name: 'Base Legs',
        category: 'body_legs',
        role: 'body',
        anchor: { x: 0, y: 0 },
        grid: ['1'],
      },
      legs_alt_corners: {
        id: 'legs_alt_corners',
        name: 'Alt Legs',
        category: 'body_legs',
        role: 'body',
        anchor: { x: 0, y: 0 },
        grid: ['1'],
      },
    },
    animations: {
      idle: {
        id: 'idle',
        name: 'Idle',
        loop: true,
        frames: [
          {
            durationMs: 100,
            layers: { legs: { partOverride: 'legs_alt_corners' } },
          },
        ],
      },
    },
  };
  const { bundle } = migrateLegacyCharacter(input);
  const alt = bundle.parts.legs_alt_corners.representations['pxs-2d'] as Pxs2DRepresentation;
  const base = bundle.parts.legs_base_corners.representations['pxs-2d'] as Pxs2DRepresentation;
  // Matching invariant: PixelAlchemist renderer.ts:413-415 leaves legs
  // overrides unsquared; only base legs carry squareBottomCorners.
  assert.equal(alt.squareBottomCorners, undefined);
  assert.equal(base.squareBottomCorners, true);
  const frame = compilePixelCharacter(bundle).frames.idle[0];
  assert.deepEqual(pixelAt(frame, 8, 15), [180, 120, 110, 255], 'override leg cell');
  assert.deepEqual(pixelAt(frame, 8, 16), [8, 8, 12, 255], 'bottom neighbour is inked');
  assert.deepEqual(pixelAt(frame, 7, 16), [0, 0, 0, 0], 'legs override does not square the bottom-left corner');
  assert.deepEqual(pixelAt(frame, 9, 16), [0, 0, 0, 0], 'legs override does not square the bottom-right corner');
});

test('weapon override to a non-attack target hides attackOnly weapons like the legacy oracle', () => {
  const input = structuredClone(legacyInputFor(assets, 'ember_scout'));
  input.animations.strike_override = {
    id: 'strike_override',
    name: 'Strike Override',
    loop: false,
    frames: [{ durationMs: 90, layers: { torso: { dx: 2, dy: -2 }, weapon: { variant: 'slash' } } }],
  };
  input.parts.weapon_scout.animationOverrides = { attack: 'strike_override' };
  const { bundle, log } = migrateLegacyCharacter(input);
  assert.deepEqual(bundle.actions.strike_override.tags, []);
  assert.deepEqual(bundle.parts.weapon_scout.actionOverrides, { attack: 'strike_override' });
  assert.deepEqual(
    log.find((entry) => entry.logicalId === 'attack'),
    { logicalId: 'attack', actionId: 'strike_override', reason: 'weapon_animation_override' },
  );
  const compiled = compilePixelCharacter(bundle);
  assert.equal(
    hasColor(compiled.frames.strike_override[0].rgba, [60, 65, 75, 255]),
    false,
    'legacy hides an attackOnly weapon whose resolved target id is not attack-prefixed',
  );
  assert.deepEqual(bundle.actions.idle.tags, []);
});

test('legacy idles do not gain an attack tag from name-only similarity', () => {
  const input = structuredClone(legacyInputFor(assets, 'ember_scout'));
  input.animations.attacker_guard = {
    id: 'attacker_guard',
    name: 'Attacker Guard',
    loop: false,
    frames: [{ durationMs: 70, layers: {} }],
  };
  input.recipe.animations = [...input.recipe.animations, 'attacker_guard'];
  const { bundle } = migrateLegacyCharacter(input);
  assert.deepEqual(bundle.actions.attacker_guard.tags, ['attack'], 'prefixed ids retain legacy tag behavior');
  assert.deepEqual(bundle.actions.idle.tags, []);
});

test('a missing weapon animationOverride target fails closed', () => {
  const input = structuredClone(legacyInputFor(assets, 'ember_scout'));
  input.parts.weapon_scout.animationOverrides = { attack: 'missing_strike' };
  // This recipe has no other override entries, so the missing target is the
  // first failure the adapter must surface.
  assert.throws(
    () => migrateLegacyCharacter(input),
    /Legacy animation 'missing_strike' not found/,
  );
});

test('a legacy part id bound to multiple slots is rejected', () => {
  const input = structuredClone(legacyInputFor(assets, 'ember_scout'));
  const shared: LegacyCharacterInput = {
    ...input,
    recipe: { ...input.recipe, equipment: { ...input.recipe.equipment, hair: 'head_scout' } },
  };
  assert.throws(() => migrateLegacyCharacter(shared), /bound to multiple slots/);
});
