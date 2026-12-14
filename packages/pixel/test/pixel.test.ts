/**
 * Pixel compiler contract: every rule reads one explicit bundle field, so each
 * case pins an expected pixel instead of a snapshot.
 *
 * Fixture canvas 16x16, groundY 12, 8 px/unit: root -> (8, 12), head -> (8, 8),
 * feet -> (8, 14). Derived armor tiers: dark [85,85,85], deep [65,62,68],
 * outline [40,38,41]; skin deep [96,71,68], outline [53,42,41].
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import type { CharacterBundle } from '@pxs-gen/protocol';
import { sampleClipState } from '@pxs-gen/protocol';
import { compilePixelCharacter, PixelCompileError } from '../src/index.ts';
import type { PixelCharacter } from '../src/index.ts';
import { ARMOR_BASE, INK, SKIN_BASE, baseBundle, part, pixelAt, type Json } from './fixtures.ts';

const EMPTY = [0, 0, 0, 0];
const ARMOR_DARK = [85, 85, 85, 255];
const ARMOR_DEEP = [65, 62, 68, 255];
const ARMOR_OUTLINE = [40, 38, 41, 255];
const SKIN_OUTLINE = [53, 42, 41, 255];

function bundle(edit: (value: Json) => void = () => {}): CharacterBundle {
  const value = baseBundle();
  edit(value);
  return value as unknown as CharacterBundle;
}

const firstFrame = (character: PixelCharacter) => character.frames.idle[0];

test('ramp derivation reproduces the legacy coefficients and rounding', () => {
  const character = compilePixelCharacter(
    bundle((value) => {
      value.palette.extensions['pxs.shading2d'] = {
        ink: INK,
        defaultOutlineStyle: 'sel_out_unified',
        slotRamps: {
          armor: { dark: [100, 100, 100, 255], mid: [150, 150, 150, 255], light: [200, 200, 200, 255] },
        },
      };
      value.parts.torso = part('torso', 'body', ['ABCD'], {
        A: { kind: 'color', slot: 'armor', shade: 1 },
        B: { kind: 'color', slot: 'armor', shade: 2 },
        C: { kind: 'color', slot: 'armor', shade: 4 },
        D: { kind: 'color', slot: 'armor', shade: 5 },
      });
    }),
    {},
  );
  const frame = firstFrame(character);
  assert.deepEqual(pixelAt(frame, 7, 12), [45, 43, 46, 255], 'outline = mix(deep, ink, 0.56)');
  assert.deepEqual(pixelAt(frame, 8, 12), [100, 100, 100, 255], 'shade 1 is the authored dark tier');
  assert.deepEqual(pixelAt(frame, 9, 12), [150, 150, 150, 255], 'shade 2 is the authored mid tier');
  assert.deepEqual(pixelAt(frame, 10, 12), [223, 218, 205, 255], 'highlight lifts light toward [255,250,222]');
  assert.deepEqual(pixelAt(frame, 11, 12), [76, 72, 79, 255], 'deep mixes dark into ink per channel');
});

test('part slotColorOverrides win over the palette slot and global slotRamps', () => {
  const character = compilePixelCharacter(
    bundle((value) => {
      value.palette.extensions['pxs.shading2d'].slotRamps = {
        armor: { dark: [100, 100, 100, 255], mid: [150, 150, 150, 255], light: [200, 200, 200, 255] },
      };
      value.parts.torso = {
        ...part('torso', 'body', ['Ad'], {
          A: { kind: 'color', slot: 'armor' },
          d: { kind: 'color', slot: 'armor', shade: 1 },
        }),
        slotColorOverrides: { armor: { baseColor: [255, 0, 0, 255] } },
      };
    }),
  );
  const frame = firstFrame(character);
  assert.deepEqual(pixelAt(frame, 8, 12), [255, 0, 0, 255], 'the part override replaces the authored mid tier');
  assert.deepEqual(pixelAt(frame, 9, 12), [161, 8, 8, 255], 'the dark tier derives from the part override');
});

test('classic ink outlines each batch as it draws, later batches overwrite', () => {
  const character = compilePixelCharacter(
    bundle((value) => {
      value.parts.legs = part('legs', 'legs', ['s']);
      value.equipment = { body: 'torso', legs: 'legs' };
    }),
  );
  const frame = firstFrame(character);
  assert.equal(character.styleId, 'classic_ink');
  assert.deepEqual(pixelAt(frame, 8, 12), ARMOR_BASE, 'the body batch keeps its own cell');
  assert.deepEqual(pixelAt(frame, 8, 14), SKIN_BASE, 'the legs batch draws after the body batch');
  assert.deepEqual(pixelAt(frame, 7, 12), INK, 'each empty 4-neighbour of a batch cell is inked');
  assert.deepEqual(pixelAt(frame, 9, 13), INK, 'the ink follows the batch silhouette downwards');
  assert.deepEqual(pixelAt(frame, 7, 14), INK, 'a later batch inks over an earlier one');
  assert.deepEqual(pixelAt(frame, 10, 13), EMPTY, 'the ink never spreads diagonally');
});

test('sticker draws one silhouette ink and keeps internal boundaries uninked', () => {
  const character = compilePixelCharacter(
    bundle((value) => {
      value.palette.extensions['pxs.shading2d'].defaultOutlineStyle = 'sticker_unified';
      value.parts.torso = part('torso', 'body', ['A']);
      value.parts.legs = part('legs', 'legs', ['s']);
      value.rig.sockets.legs = { pivot: [0.125, 0, 0] };
      value.rig.slots.legs.socket = 'legs';
      value.equipment = { body: 'torso', legs: 'legs' };
    }),
  );
  const frame = firstFrame(character);
  assert.equal(character.styleId, 'sticker_unified');
  assert.deepEqual(pixelAt(frame, 8, 12), ARMOR_BASE, 'the first layer keeps its material');
  assert.deepEqual(pixelAt(frame, 9, 12), SKIN_BASE, 'an internal seam is never inked');
  assert.deepEqual(pixelAt(frame, 7, 12), INK, 'the outer silhouette is inked once');
  assert.deepEqual(pixelAt(frame, 10, 12), INK, 'the far edge of the silhouette is inked once');
});

test('sel-out outlines from the adjacent ramp and casts AO from the cell above', () => {
  const character = compilePixelCharacter(
    bundle((value) => {
      value.palette.extensions['pxs.shading2d'].defaultOutlineStyle = 'sel_out_unified';
      value.parts.torso = part('torso', 'body', ['.', 'A']);
      value.rig.slots.legs.socket = 'root';
      value.parts.legs = part('legs', 'legs', ['s']);
      value.equipment = { body: 'torso', legs: 'legs' };
    }),
  );
  const frame = firstFrame(character);
  assert.equal(character.styleId, 'sel_out_unified');
  assert.deepEqual(pixelAt(frame, 8, 13), ARMOR_DARK, 'a shade-2 lower cell under a higher layer takes dark');
  assert.deepEqual(pixelAt(frame, 8, 12), SKIN_BASE, 'the higher layer keeps its material');
  assert.deepEqual(pixelAt(frame, 7, 12), SKIN_OUTLINE, 'the outline samples the adjacent skin ramp');
  assert.deepEqual(pixelAt(frame, 7, 13), ARMOR_OUTLINE, 'the outline samples the adjacent armor ramp');
});

test('sel-out AO keeps the legacy guards, VFX gating and tier selection', () => {
  const build = (symbol: string, edit: (value: Json) => void = () => {}): CharacterBundle =>
    bundle((value) => {
      value.palette.extensions['pxs.shading2d'].defaultOutlineStyle = 'sel_out_unified';
      value.rig.slots.legs.socket = 'root';
      value.parts.torso = part('torso', 'body', ['.', symbol], {
        m: { kind: 'color', slot: 'armor', shade: 2 },
        d: { kind: 'color', slot: 'armor', shade: 1 },
        o: { kind: 'color', slot: 'armor', shade: 0 },
      });
      value.parts.legs = part('legs', 'legs', ['s']);
      value.equipment = { body: 'torso', legs: 'legs' };
      edit(value);
    });

  assert.deepEqual(pixelAt(firstFrame(compilePixelCharacter(build('d'))), 8, 13), ARMOR_DEEP, 'shade 1 takes deep');
  assert.deepEqual(pixelAt(firstFrame(compilePixelCharacter(build('o'))), 8, 13), ARMOR_OUTLINE, 'shade 0 is untouched');

  const vfxCaster = build('m', (value) => {
    value.rig.slots.legs.group = 'vfx';
  });
  assert.deepEqual(
    pixelAt(firstFrame(compilePixelCharacter(vfxCaster)), 8, 13),
    ARMOR_BASE,
    'a non-vfx material in a vfx slot casts no AO on cells below',
  );

  const vfxReceiver = build('m', (value) => {
    value.rig.slots.body.group = 'vfx';
  });
  assert.deepEqual(
    pixelAt(firstFrame(compilePixelCharacter(vfxReceiver)), 8, 13),
    ARMOR_BASE,
    'a non-vfx material in a vfx slot is not darkened from above',
  );

  const noOutline = build('m', (value) => {
    value.parts.torso.representations['pxs-2d'].noOutline = true;
  });
  assert.deepEqual(pixelAt(firstFrame(compilePixelCharacter(noOutline)), 8, 13), ARMOR_BASE, 'a noOutline lower cell is untouched');

  const aboveNoOutline = build('m', (value) => {
    value.parts.legs.representations['pxs-2d'].noOutline = true;
  });
  assert.deepEqual(pixelAt(firstFrame(compilePixelCharacter(aboveNoOutline)), 8, 13), ARMOR_BASE, 'a noOutline above cell casts nothing');

  const sideNeighbour = build('m', (value) => {
    value.parts.legs = part('legs', 'legs', ['s']);
    value.parts.legs.representations['pxs-2d'].anchor = [-1, -1];
  });
  assert.deepEqual(
    pixelAt(firstFrame(compilePixelCharacter(sideNeighbour)), 8, 13),
    ARMOR_BASE,
    'only the cell directly above casts AO',
  );
});

test('sel-out AO ignores same-batch overlaps and honours layer order across batches', () => {
  const build = (split: boolean): CharacterBundle =>
    bundle((value) => {
      value.palette.extensions['pxs.shading2d'].defaultOutlineStyle = 'sel_out_unified';
      value.rig.slots.legs.socket = 'root';
      value.parts.torso = part('torso', 'body', ['.', 'A']);
      value.parts.legs = part('legs', 'legs', ['s']);
      value.rig.extensions['pxs.rig2d'].batches = split
        ? [
            { id: 'body', slots: ['body'] },
            { id: 'legs', slots: ['legs'] },
          ]
        : [{ id: 'body', slots: ['body', 'legs'] }];
      value.equipment = { body: 'torso', legs: 'legs' };
    });
  assert.deepEqual(
    pixelAt(firstFrame(compilePixelCharacter(build(false))), 8, 13),
    ARMOR_BASE,
    'slots in the same batch share one layer order',
  );
  assert.deepEqual(
    pixelAt(firstFrame(compilePixelCharacter(build(true))), 8, 13),
    ARMOR_DARK,
    'a later batch casts AO',
  );
});

test('unified outlines square flagged bottom corners only', () => {
  for (const outlineStyle of ['sticker_unified', 'sel_out_unified']) {
    const character = compilePixelCharacter(
      bundle((value) => {
        value.palette.extensions['pxs.shading2d'].defaultOutlineStyle = outlineStyle;
        value.parts.torso = part('torso', 'body', ['A']);
        value.rig.extensions['pxs.rig2d'].batches = [{ id: 'body', slots: ['body'], squareBottomCorners: true }];
      }),
    );
    const frame = firstFrame(character);
    const corner = outlineStyle === 'sticker_unified' ? INK : ARMOR_OUTLINE;
    assert.deepEqual(pixelAt(frame, 7, 13), corner, `${outlineStyle} squares the bottom-left corner`);
    assert.deepEqual(pixelAt(frame, 9, 13), corner, `${outlineStyle} squares the bottom-right corner`);
    assert.deepEqual(pixelAt(frame, 6, 13), EMPTY, `${outlineStyle} adds only the diagonal corners`);
  }
});

test('unified corners tint from each diagonal material in Sel-Out and use ink in sticker', () => {
  const build = (outlineStyle: string): CharacterBundle =>
    bundle((value) => {
      value.palette.extensions['pxs.shading2d'].defaultOutlineStyle = outlineStyle;
      value.rig.slots.legs.socket = 'root';
      value.parts.torso = part('torso', 'body', ['A']);
      value.parts.legs = part('legs', 'legs', ['s']);
      value.parts.legs.representations['pxs-2d'].anchor = [-1, 0];
      value.rig.extensions['pxs.rig2d'].batches = [{ id: 'body', slots: ['body', 'legs'], squareBottomCorners: true }];
      value.equipment = { body: 'torso', legs: 'legs' };
    });

  const sticker = firstFrame(compilePixelCharacter(build('sticker_unified')));
  assert.deepEqual(pixelAt(sticker, 7, 13), INK, 'sticker squares the armor corner with ink');
  assert.deepEqual(pixelAt(sticker, 10, 13), INK, 'sticker squares the skin corner with ink');

  const selOut = firstFrame(compilePixelCharacter(build('sel_out_unified')));
  assert.deepEqual(pixelAt(selOut, 8, 12), ARMOR_BASE, 'armor cell stays unchanged');
  assert.deepEqual(pixelAt(selOut, 9, 12), SKIN_BASE, 'skin cell stays unchanged');
  assert.deepEqual(pixelAt(selOut, 7, 13), ARMOR_OUTLINE, 'the armor corner takes the armor ramp outline');
  assert.deepEqual(pixelAt(selOut, 10, 13), SKIN_OUTLINE, 'the skin corner takes the skin ramp outline');
  assert.deepEqual(pixelAt(selOut, 6, 13), EMPTY, 'no corner is added beyond the diagonals');
});

test('grid ink never counts as a generated outline source for the corner pass', () => {
  for (const outlineStyle of ['sticker_unified', 'sel_out_unified']) {
    const character = compilePixelCharacter(
      bundle((value) => {
        value.palette.extensions['pxs.shading2d'].defaultOutlineStyle = outlineStyle;
        value.parts.torso = part('torso', 'body', ['#A'], {
          '#': { kind: 'ink' },
          A: { kind: 'color', slot: 'armor' },
        });
        value.rig.extensions['pxs.rig2d'].batches = [{ id: 'body', slots: ['body'], squareBottomCorners: true }];
      }),
    );
    const frame = firstFrame(character);
    assert.deepEqual(pixelAt(frame, 8, 12), INK, 'the grid ink symbol keeps its own colour');
    assert.deepEqual(pixelAt(frame, 9, 12), ARMOR_BASE, 'the material cell stays unchanged');
    assert.deepEqual(pixelAt(frame, 7, 12), EMPTY, 'grid ink casts no translucent outline');
    assert.deepEqual(pixelAt(frame, 8, 13), EMPTY, 'grid ink is not a generated outline for Pass B');
    assert.deepEqual(
      pixelAt(frame, 10, 13),
      outlineStyle === 'sticker_unified' ? INK : ARMOR_OUTLINE,
      'the real material diagonal still squares',
    );
  }
});

test('classic squareBottomCorners applies per part cell with the batch flag as default', () => {
  const character = compilePixelCharacter(
    bundle((value) => {
      value.parts.torso = part('torso', 'body', ['A']);
      value.parts.torso.representations['pxs-2d'].squareBottomCorners = false;
      value.parts.legs = part('legs', 'legs', ['s']);
      value.parts.legs.representations['pxs-2d'].squareBottomCorners = true;
      value.rig.extensions['pxs.rig2d'].batches = [{ id: 'body', slots: ['body', 'legs'], squareBottomCorners: true }];
      value.equipment = { body: 'torso', legs: 'legs' };
    }),
  );
  const frame = firstFrame(character);
  assert.deepEqual(pixelAt(frame, 8, 13), INK, 'the torso bottom edge is inked');
  assert.deepEqual(pixelAt(frame, 7, 13), EMPTY, 'a part flag false overrides the batch default');
  assert.deepEqual(pixelAt(frame, 7, 15), INK, 'the flagged legs part squares its bottom-left corner');
  assert.deepEqual(pixelAt(frame, 9, 15), INK, 'the flagged legs part squares its bottom-right corner');
});

test('squareBottomCorners squares the bottom edge of every classic ink batch', () => {
  const build = (squareBottomCorners: boolean): CharacterBundle =>
    bundle((value) => {
      value.parts.torso = part('torso', 'body', ['A']);
      value.rig.extensions['pxs.rig2d'].batches = [
        { id: 'body', slots: ['body'], ...(squareBottomCorners ? { squareBottomCorners: true } : {}) },
      ];
    });
  const plain = firstFrame(compilePixelCharacter(build(false)));
  assert.deepEqual(pixelAt(plain, 8, 12), ARMOR_BASE);
  assert.deepEqual(pixelAt(plain, 8, 13), INK, 'the bottom neighbour is inked either way');
  assert.deepEqual(pixelAt(plain, 7, 13), EMPTY, 'plain classic ink leaves the bottom corners open');

  const squared = firstFrame(compilePixelCharacter(build(true)));
  assert.deepEqual(pixelAt(squared, 7, 13), INK, 'the bottom-left corner is squared');
  assert.deepEqual(pixelAt(squared, 9, 13), INK, 'the bottom-right corner is squared');
  assert.deepEqual(pixelAt(squared, 6, 13), EMPTY, 'only the diagonal corners are added');
});

test('clipRule uses the target grid top inclusively and never clips the target slot', () => {
  const build = (frameSockets: Json, clipRule?: Json): CharacterBundle =>
    bundle((value) => {
      value.parts.torso = part('torso', 'body', ['AAA', 'AAA', 'AAA', 'AAA']);
      value.parts.legs = part('legs', 'legs', ['.', 's']);
      value.rig.extensions['pxs.rig2d'].batches = [
        { id: 'body', slots: ['body'], ...(clipRule ? { clipRule } : {}) },
        { id: 'legs', slots: ['legs'] },
      ];
      value.clips.idle.frames = [{ durationMs: 100, sockets: frameSockets }];
      value.equipment = { body: 'torso', legs: 'legs' };
    });

  // Legs grid starts with an empty top row at y=14; its only cell sits at y=15.
  const rule = { targetSlot: 'legs', edge: 'top' };
  const clipped = firstFrame(compilePixelCharacter(build({}, rule)));
  assert.deepEqual(pixelAt(clipped, 9, 14), ARMOR_BASE, 'the boundary row at the target grid top is kept');
  assert.deepEqual(pixelAt(clipped, 10, 15), INK, 'the torso row past the blank top row is clipped away');

  const unclipped = firstFrame(compilePixelCharacter(build({})));
  assert.deepEqual(pixelAt(unclipped, 10, 15), ARMOR_BASE, 'without clipRule every torso row survives');

  const nullOverride = firstFrame(compilePixelCharacter(build({ feet: { partOverride: null } }, rule)));
  assert.deepEqual(pixelAt(nullOverride, 10, 15), ARMOR_BASE, 'a null partOverride disables the clip');

  const replaced = firstFrame(compilePixelCharacter(build({ feet: { partOverride: 'torso' } }, rule)));
  assert.deepEqual(pixelAt(replaced, 10, 15), ARMOR_BASE, 'a string partOverride also disables the clip');
  assert.deepEqual(pixelAt(replaced, 8, 14), ARMOR_BASE, 'the override part draws at the target slot');

  const sameBatch = bundle((value) => {
    value.parts.torso = part('torso', 'body', ['AA', 'AA', 'AA', 'AA']);
    value.parts.legs = part('legs', 'legs', ['s', 's']);
    value.rig.extensions['pxs.rig2d'].batches = [{ id: 'body', slots: ['body', 'legs'], clipRule: rule }];
    value.equipment = { body: 'torso', legs: 'legs' };
  });
  const grouped = firstFrame(compilePixelCharacter(sameBatch));
  assert.deepEqual(pixelAt(grouped, 8, 15), SKIN_BASE, 'the target slot in the same batch is not clipped');
  assert.deepEqual(pixelAt(grouped, 9, 14), ARMOR_BASE, 'the inclusive boundary row survives in a grouped batch');
  assert.deepEqual(pixelAt(grouped, 9, 15), INK, 'the torso row beyond the limit is clipped in a grouped batch');
});

test('visibility predicates gate on action tags and the socket pose', () => {
  const character = compilePixelCharacter(
    bundle((value) => {
      value.parts.blade = {
        ...part('blade', 'weapon', ['s']),
        visibility: { whenActionTags: ['attack'], poseNotIn: ['default'] },
      };
      value.actions.attack = { id: 'attack', priority: 10, loop: false, tags: ['attack'], clipId: 'attack' };
      value.actions.walk = { id: 'walk', priority: 1, loop: false, clipId: 'walk' };
      value.clips.attack = {
        id: 'attack',
        loop: false,
        frames: [{ durationMs: 100, sockets: {} }, { durationMs: 100, sockets: { root: { pose: 'strike' } } }],
      };
      value.clips.walk = {
        id: 'walk',
        loop: false,
        frames: [{ durationMs: 100, sockets: { root: { pose: 'strike' } } }],
      };
      value.equipment = { body: 'torso', weapon: 'blade' };
    }),
  );
  assert.deepEqual(pixelAt(character.frames.idle[0], 8, 12), ARMOR_BASE, 'no attack tag hides the blade');
  assert.deepEqual(pixelAt(character.frames.attack[0], 8, 12), ARMOR_BASE, 'a default pose hides the blade');
  assert.deepEqual(pixelAt(character.frames.attack[1], 8, 12), SKIN_BASE, 'tag plus non-default pose shows it');
  assert.deepEqual(pixelAt(character.frames.walk[0], 8, 12), ARMOR_BASE, 'a pose alone does not satisfy the tags');

  const poseIn = compilePixelCharacter(
    bundle((value) => {
      value.parts.blade = { ...part('blade', 'weapon', ['s']), visibility: { poseIn: ['strike'] } };
      value.actions.attack = { id: 'attack', priority: 10, loop: false, clipId: 'attack' };
      value.clips.attack = {
        id: 'attack',
        loop: false,
        frames: [{ durationMs: 100, sockets: {} }, { durationMs: 100, sockets: { root: { pose: 'strike' } } }],
      };
      value.equipment = { body: 'torso', weapon: 'blade' };
    }),
  );
  assert.deepEqual(pixelAt(poseIn.frames.idle[0], 8, 12), ARMOR_BASE, 'a missing pose reads as default and fails poseIn');
  assert.deepEqual(pixelAt(poseIn.frames.attack[1], 8, 12), SKIN_BASE, 'poseIn admits the listed pose');
});

test('hidesSlots follows equipment, not draw order, and hideEquipment empties gear', () => {
  const build = (): CharacterBundle =>
    bundle((value) => {
      value.parts.helmet = { ...part('helmet', 'helmet', ['A']), hidesSlots: ['hair'] };
      value.equipment = { body: 'torso', hair: 'hair', helmet: 'helmet' };
    });

  const dressed = compilePixelCharacter(build());
  assert.deepEqual(pixelAt(firstFrame(dressed), 8, 8), ARMOR_BASE, 'the helmet hides the hair it covers');

  const bodyOnly = compilePixelCharacter(build(), { hideEquipment: true });
  assert.deepEqual(pixelAt(firstFrame(bodyOnly), 8, 8), SKIN_BASE, 'hideEquipment makes gear unequipped for hidesSlots');

  const hideIgnored = compilePixelCharacter(
    bundle((value) => {
      value.parts.helmet = part('helmet', 'helmet', ['A']);
      value.equipment = { body: 'torso', hair: 'hair', helmet: 'helmet' };
    }),
  );
  assert.deepEqual(pixelAt(firstFrame(hideIgnored), 8, 8), ARMOR_BASE, 'the helmet still covers the hair');
});

test('hideWhenEquipmentHidden hides an opting-in part only while equipment is hidden', () => {
  const build = (): CharacterBundle =>
    bundle((value) => {
      value.parts.torso = { ...part('torso', 'body', ['A']), visibility: { hideWhenEquipmentHidden: true } };
    });
  assert.deepEqual(pixelAt(firstFrame(compilePixelCharacter(build())), 8, 12), ARMOR_BASE, 'the part draws normally');
  assert.deepEqual(
    pixelAt(firstFrame(compilePixelCharacter(build(), { hideEquipment: true })), 8, 12),
    EMPTY,
    'hideEquipment also hides a part whose predicate opts in',
  );
});

test('outlinePolicy none draws without outline and separate outlines the batch on its own', () => {
  const classicNone = compilePixelCharacter(
    bundle((value) => {
      value.parts.torso = part('torso', 'body', ['A']);
      value.rig.extensions['pxs.rig2d'].batches = [{ id: 'body', slots: ['body'], outlinePolicy: 'none' }];
    }),
  );
  assert.deepEqual(pixelAt(firstFrame(classicNone), 8, 12), ARMOR_BASE);
  assert.deepEqual(pixelAt(firstFrame(classicNone), 7, 12), EMPTY, 'classic none leaves neighbours uninked');

  const build = (policy: string | undefined): CharacterBundle =>
    bundle((value) => {
      value.palette.extensions['pxs.shading2d'].defaultOutlineStyle = 'sticker_unified';
      value.rig.slots.legs.socket = 'root';
      value.parts.torso = part('torso', 'body', ['A']);
      value.parts.legs = part('legs', 'legs', ['s']);
      value.parts.legs.representations['pxs-2d'].anchor = [-1, 0];
      value.rig.extensions['pxs.rig2d'].batches = [
        { id: 'body', slots: ['body'], ...(policy ? { outlinePolicy: policy } : {}) },
        { id: 'legs', slots: ['legs'], ...(policy ? { outlinePolicy: policy } : {}) },
      ];
      value.equipment = { body: 'torso', legs: 'legs' };
    });
  const inherit = firstFrame(compilePixelCharacter(build(undefined)));
  assert.deepEqual(pixelAt(inherit, 8, 12), ARMOR_BASE, 'inherit links the silhouette with no internal ink');
  assert.deepEqual(pixelAt(inherit, 9, 12), SKIN_BASE);

  const separate = firstFrame(compilePixelCharacter(build('separate')));
  assert.deepEqual(pixelAt(separate, 8, 12), INK, 'separate outlines each batch on its own buffer');
  assert.deepEqual(pixelAt(separate, 9, 12), SKIN_BASE, 'the later batch draws over the earlier ink');

  const none = firstFrame(compilePixelCharacter(build('none')));
  assert.deepEqual(pixelAt(none, 7, 12), EMPTY, 'unified none removes the outline source entirely');
});

test('sel-out contour samples the right neighbour first, then left, down, up', () => {
  const character = compilePixelCharacter(
    bundle((value) => {
      value.palette.extensions['pxs.shading2d'].defaultOutlineStyle = 'sel_out_unified';
      value.rig.slots.legs.socket = 'root';
      value.parts.torso = part('torso', 'body', ['A']);
      value.parts.torso.representations['pxs-2d'].anchor = [-1, 0];
      value.parts.legs = part('legs', 'legs', ['s']);
      value.parts.legs.representations['pxs-2d'].anchor = [0, 1];
      value.equipment = { body: 'torso', legs: 'legs' };
    }),
  );
  const frame = firstFrame(character);
  // (8,12) is empty: armor sits right at (9,12), skin sits up at (8,11).
  assert.deepEqual(pixelAt(frame, 8, 12), ARMOR_OUTLINE, 'the right neighbour wins over the upper one');
  assert.deepEqual(pixelAt(frame, 10, 12), ARMOR_OUTLINE, 'the left neighbour samples armor');
  assert.deepEqual(pixelAt(frame, 7, 11), SKIN_OUTLINE, 'the right neighbour samples skin');
});

test('frames carry sampling metadata and pack deterministically', () => {
  const build = (): CharacterBundle =>
    bundle((value) => {
      value.rig.sockets.hand = { parent: 'root', pivot: [0, 0, 0] };
      value.rig.slots.weapon.socket = 'hand';
      value.parts.blade = part('blade', 'weapon', ['s']);
      value.equipment = { body: 'torso', weapon: 'blade' };
      value.actions.b = { id: 'b', priority: 2, loop: false, clipId: 'b' };
      value.actions.a = { id: 'a', priority: 1, loop: false, clipId: 'a' };
      value.clips.a = { id: 'a', loop: false, frames: [{ durationMs: 60, sockets: {} }] };
      value.clips.b = {
        id: 'b',
        loop: false,
        frames: [{ durationMs: 40, sockets: {} }, { durationMs: 70, sockets: { hand: { translate: [0.5, 0, 0] } } }],
      };
    });
  const character = compilePixelCharacter(build());
  assert.deepEqual(Object.keys(character.frames), ['a', 'b', 'idle'], 'frames are grouped by sorted action id');
  assert.equal(character.atlas.width, 32, 'four frames pack into two columns of 16');
  assert.equal(character.atlas.height, 32);
  assert.equal(character.atlas.rgba.length, 32 * 32 * 4);

  const frame = character.frames.b[1];
  assert.equal(frame.actionId, 'b');
  assert.equal(frame.frameIndex, 1);
  assert.equal(frame.durationMs, 70);
  assert.equal(frame.width, 16);
  assert.equal(frame.height, 16);
  assert.deepEqual(frame.state, sampleClipState(build(), 'b', 40), 'the frame carries its sampled clip state');
  assert.deepEqual(pixelAt(character.frames.b[0], 8, 12), SKIN_BASE, 'the blade sits on the root socket');
  assert.deepEqual(pixelAt(frame, 12, 12), SKIN_BASE, 'translate 0.5 units moves the blade 4 px');
  assert.deepEqual(pixelAt(frame, 8, 12), ARMOR_BASE, 'the moved blade leaves the torso visible');

  // Frame order in the atlas: a (col 0, row 0), b[0] (col 1, row 0), b[1] (col 0, row 1), idle (col 1, row 1).
  const atlas = { width: character.atlas.width, rgba: character.atlas.rgba };
  assert.deepEqual(pixelAt(atlas, 9, 12), INK, 'a[0] weapon ink lands at the first cell');
  assert.deepEqual(pixelAt(atlas, 12, 28), SKIN_BASE, 'b[1] blade lands in the third cell');
  assert.deepEqual(pixelAt(atlas, 9, 28), ARMOR_BASE, 'b[1] torso lands in the third cell');

  const again = compilePixelCharacter(build());
  assert.deepEqual(character.atlas.rgba, again.atlas.rgba, 'packing depends only on the bundle');
});

test('a facing mirror flips assembled pixels, not the rig', () => {
  const build = (): CharacterBundle =>
    bundle((value) => {
      value.rig.extensions['pxs.rig2d'].facingMirrors = { w: true };
    });
  const east = compilePixelCharacter(build(), { facing: 'e' });
  const west = compilePixelCharacter(build(), { facing: 'w' });
  assert.deepEqual(pixelAt(firstFrame(east), 8, 12), ARMOR_BASE);
  assert.deepEqual(pixelAt(firstFrame(west), 6, 12), ARMOR_BASE, 'x mirrors to width - 1 - x');
  assert.deepEqual(pixelAt(firstFrame(west), 7, 12), ARMOR_BASE, 'the outline at 7 is a material cell after the flip');
  assert.deepEqual(pixelAt(firstFrame(west), 8, 12), INK, 'mirroring happens after the ink pass');
  assert.deepEqual(pixelAt(firstFrame(west), 10, 12), EMPTY);
});

test('compilation refuses bundles that fail validation or capability checks', () => {
  const ragged = bundle((value) => {
    value.parts.torso = part('torso', 'body', ['AA', 'A']);
  });
  assert.throws(
    () => compilePixelCharacter(ragged),
    (error: unknown) => error instanceof PixelCompileError && error.issues.some((issue) => issue.code === 'GRID_RECT'),
    'a ragged grid is refused with its issue',
  );

  const rotating = bundle((value) => {
    value.clips.idle.frames = [{ durationMs: 100, sockets: { root: { rotate: [0, 0, 0.5] } } }];
  });
  assert.throws(
    () => compilePixelCharacter(rotating),
    (error: unknown) =>
      error instanceof PixelCompileError && error.issues.some((issue) => issue.code === 'CAP_UNSUPPORTED_CHANNEL'),
    'a 2D-unsupported channel is refused with its issue',
  );

  const malformed = { ...baseBundle(), palette: undefined } as unknown as CharacterBundle;
  assert.throws(
    () => compilePixelCharacter(malformed),
    (error: unknown) => error instanceof PixelCompileError && error.issues.length > 0,
    'a structurally malformed bundle throws PixelCompileError, not a TypeError',
  );

  const badStyle = bundle((value) => {
    value.palette.extensions['pxs.shading2d'].defaultOutlineStyle = 'bogus';
  });
  assert.throws(
    () => compilePixelCharacter(badStyle),
    (error: unknown) =>
      error instanceof PixelCompileError && error.issues.some((issue) => issue.code === 'PIXEL_STYLE_UNKNOWN'),
    'an unknown outline style is refused',
  );

  const badSymbol = bundle((value) => {
    value.parts.torso = part('torso', 'body', ['Z']);
  });
  assert.throws(
    () => compilePixelCharacter(badSymbol),
    (error: unknown) => error instanceof PixelCompileError && error.issues.some((issue) => issue.code === 'PIXEL_SYMBOL'),
    'an unknown grid symbol is refused with its coordinates',
  );

  const noMaterial = bundle((value) => {
    value.parts.torso = part('torso', 'body', ['Z'], { Z: { kind: 'color' } });
  });
  assert.throws(
    () => compilePixelCharacter(noMaterial),
    (error: unknown) => error instanceof PixelCompileError && error.issues.some((issue) => issue.code === 'PIXEL_MATERIAL'),
    'a color symbol without a material slot is refused',
  );

  const noRig2d = bundle((value) => {
    delete value.rig.extensions['pxs.rig2d'];
  });
  assert.throws(
    () => compilePixelCharacter(noRig2d),
    (error: unknown) =>
      error instanceof PixelCompileError && error.issues.some((issue) => issue.code === 'PIXEL_MISSING_RIG2D'),
    'a bundle without pxs.rig2d is refused',
  );

  const cyclicParents = bundle((value) => {
    value.rig.sockets.root.parent = 'head';
  });
  assert.throws(
    () => compilePixelCharacter(cyclicParents),
    (error: unknown) =>
      error instanceof PixelCompileError && error.issues.some((issue) => issue.code === 'SOCKET_CYCLE'),
    'a socket parent cycle is refused instead of hanging compilation',
  );

  const malformedRule = bundle((value) => {
    value.actions.idle.clipRules = [null];
  });
  assert.throws(
    () => compilePixelCharacter(malformedRule),
    (error: unknown) =>
      error instanceof PixelCompileError && error.issues.some((issue) => issue.code === 'CLIP_RULE_SHAPE'),
    'a malformed clip rule is refused instead of crashing or dropping the action',
  );

  const malformedFrame = bundle((value) => {
    value.clips.idle.frames = [null];
  });
  assert.throws(
    () => compilePixelCharacter(malformedFrame),
    (error: unknown) =>
      error instanceof PixelCompileError && error.issues.some((issue) => issue.code === 'KEYFRAME_SHAPE'),
    'a malformed keyframe is refused instead of throwing a raw TypeError',
  );

  const missingFrames = bundle((value) => {
    delete value.clips.idle.frames;
  });
  assert.throws(
    () => compilePixelCharacter(missingFrames),
    (error: unknown) =>
      error instanceof PixelCompileError && error.issues.some((issue) => issue.code === 'CLIP_SHAPE'),
    'a clip without frames is refused instead of throwing a raw TypeError',
  );

  const malformedVisibility = bundle((value) => {
    value.parts.torso.visibility = { whenActionTags: 'attack' };
  });
  assert.throws(
    () => compilePixelCharacter(malformedVisibility),
    (error: unknown) =>
      error instanceof PixelCompileError && error.issues.some((issue) => issue.code === 'VISIBILITY_SHAPE'),
    'a malformed visibility predicate is refused instead of throwing a raw TypeError',
  );

  const malformedPivot = bundle((value) => {
    value.rig.sockets.root = {};
  });
  assert.throws(
    () => compilePixelCharacter(malformedPivot),
    (error: unknown) =>
      error instanceof PixelCompileError && error.issues.some((issue) => issue.code === 'SOCKET_SHAPE'),
    'a malformed socket pivot is refused instead of throwing a raw TypeError',
  );
});

test('clip rules select part-tag clips without a facing option', () => {
  const build = (clipRules: Json[]): CharacterBundle =>
    bundle((value) => {
      value.parts.torso.tags = ['heavy'];
      value.actions.idle.clipRules = clipRules;
      value.clips.walk = {
        id: 'walk',
        loop: true,
        frames: [
          { durationMs: 100, sockets: {} },
          { durationMs: 100, sockets: {} },
        ],
      };
    });
  const partTag = compilePixelCharacter(
    build([{ whenFacing: 'w', clipId: 'walk' }, { whenPartTags: ['heavy'], clipId: 'walk' }]),
  );
  assert.equal(partTag.frames.idle.length, 2, 'the part-tag rule selects the walk clip without facing');
  const facingOnly = compilePixelCharacter(build([{ whenFacing: 'w', clipId: 'walk' }]));
  assert.equal(facingOnly.frames.idle.length, 1, 'a facing-only rule does not match when facing is omitted');
});

test('fractional projection coordinates are refused before rendering', () => {
  const fractionalGround = bundle((value) => {
    value.rig.extensions['pxs.rig2d'].defaultProjection.groundY = 12.5;
  });
  assert.throws(
    () => compilePixelCharacter(fractionalGround),
    (error: unknown) => error instanceof PixelCompileError && error.issues.length > 0,
    'a fractional groundY is refused instead of dropping cells',
  );
});

test('the compiler is deterministic', () => {
  const first = compilePixelCharacter(bundle());
  const second = compilePixelCharacter(bundle());
  assert.deepEqual(first.frames.idle[0].rgba, second.frames.idle[0].rgba);
  assert.deepEqual(first.atlas.rgba, second.atlas.rgba);
});
