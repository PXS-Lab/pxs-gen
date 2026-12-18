import { compileV2Character, composeV2Frame, type V2LayerTransform, type V2ScenePart } from '@pxs-gen/pixel';
import {
  BODY_GUIDE_ORIGIN,
  BODY_GUIDE_SIZE,
  BODY_SLOTS,
  EQUIPMENT_SLOTS,
  GROUND_Y,
  HUMANOID_64_BASE,
  LAYER_GROUPS,
  POSE_VARIANTS,
  PRESET_ACTION_IDS,
  REQUIRED_LAYER_POSES,
  SLOT_ANCHORS,
  createHumanoid64WhiteboxBundle,
  type BodySlot,
  type EquipmentSlot,
  type LayerGroup,
  type PoseVariant,
} from '@pxs-gen/protocol';

import { encodePng } from './png.ts';
import { SLOT_REGIONS } from './slot-regions.ts';
import { WorkspaceError } from './transaction.ts';

export type GuideBackground = 'transparent' | `#${string}`;

export interface GuideImage {
  name: string;
  width: number;
  height: number;
  rgba: Uint8Array;
  png: Uint8Array;
}

export interface PromptTemplate {
  schema: 'pxs-gen/prompt-template/1';
  subject: 'character' | 'action';
  text: string;
}

export interface CharacterGuide {
  images: readonly GuideImage[];
  prompt: PromptTemplate;
}

export interface ActionGuide {
  images: readonly GuideImage[];
  prompt: PromptTemplate;
}

type Color = readonly [number, number, number, number];

const SLOT_LAYER: Readonly<Record<EquipmentSlot, LayerGroup>> = {
  hair: 'head',
  helmet: 'head',
  chest: 'torso',
  arms_gear: 'arms',
  legs_gear: 'legs',
  cape: 'cape',
  weapon: 'weapon',
  offhand: 'offhand',
};

const SLOT_COLORS: Readonly<Record<EquipmentSlot, Color>> = {
  hair: [239, 71, 111, 255],
  helmet: [255, 209, 102, 255],
  chest: [6, 214, 160, 255],
  arms_gear: [17, 138, 178, 255],
  legs_gear: [247, 140, 107, 255],
  cape: [155, 93, 229, 255],
  weapon: [241, 91, 181, 255],
  offhand: [0, 187, 249, 255],
};

const GRID_COLOR: Color = [136, 146, 160, 255];
const GROUND_COLOR: Color = [255, 45, 85, 255];
const BODY_GUIDE_COLOR: Color = [0, 229, 255, 255];
const ANCHOR_COLOR: Color = [255, 230, 0, 255];
const LEGEND_ROW_HEIGHT = 8;
const LEGEND_LEFT_PAD = 1;
const LEGEND_RIGHT_PAD = 1;
const LEGEND_SWATCH_WIDTH = 4;
const LEGEND_SWATCH_HEIGHT = 5;
const LEGEND_SWATCH_GAP = 2;
const LEGEND_TEXT_COLUMNS = Math.max(...EQUIPMENT_SLOTS.map((slot) => slot.length)) * 6;
const LAYER_LEGEND_GAP = 3;
const ACTION_SCALE = 4;
const ACTION_CELL_SIZE = 64 * ACTION_SCALE;
const ACTION_GRID_HEIGHT = 64 * ACTION_SCALE;
const ACTION_ID_PATTERN = /^[a-z][a-z0-9_]{0,31}$/;
const BODY_LAYER: Readonly<Record<BodySlot, LayerGroup>> = {
  head: 'head',
  torso: 'torso',
  bust: 'bust',
  arms: 'arms',
  legs: 'legs',
};

const LAYER_KEY_COLORS: Readonly<Record<LayerGroup, Color>> = {
  cape: [0xaa, 0x00, 0xff, 255],
  legs: [0xff, 0xff, 0x00, 255],
  torso: [0x00, 0xff, 0xff, 255],
  bust: [0xff, 0x00, 0xff, 255],
  head: [0xff, 0x88, 0x00, 255],
  arms: [0x00, 0xff, 0x00, 255],
  offhand: [0x00, 0x00, 0xff, 255],
  weapon: [0xff, 0x00, 0x00, 255],
  vfx: [0xff, 0xff, 0xff, 255],
};

const LAYER_KEY_HEX: Readonly<Record<LayerGroup, string>> = {
  cape: '#aa00ff',
  legs: '#ffff00',
  torso: '#00ffff',
  bust: '#ff00ff',
  head: '#ff8800',
  arms: '#00ff00',
  offhand: '#0000ff',
  weapon: '#ff0000',
  vfx: '#ffffff',
};

const POSE_DESCRIPTIONS: Readonly<Record<PoseVariant, string>> = {
  default: 'neutral rest pose of the part',
  idle_a: 'idle breathing frame A',
  idle_b: 'idle breathing frame B',
  walk_a: 'walk contact frame A',
  pass_a: 'walk passing frame A',
  walk_b: 'walk contact frame B',
  pass_b: 'walk passing frame B',
  windup: 'strike windup before impact',
  strike: 'forward strike at full extension',
  follow: 'follow-through after impact',
  thrust: 'straight thrust extension',
  guard_low: 'low guard with the part tucked down',
  upward: 'upward swing or raised guard',
  back_swing: 'backward swing behind the body',
};

/** Minimal built-in 5x7 pixel font covering the eight slot ids. */
const FONT_5X7: Readonly<Record<string, readonly string[]>> = {
  a: ['.....', '.###.', '....#', '.####', '#...#', '#...#', '.####'],
  b: ['#....', '#....', '####.', '#...#', '#...#', '#...#', '####.'],
  c: ['.....', '.###.', '#...#', '#....', '#....', '#...#', '.###.'],
  d: ['....#', '....#', '.####', '#...#', '#...#', '#...#', '.####'],
  e: ['.....', '.###.', '#...#', '#####', '#....', '#...#', '.###.'],
  f: ['..##.', '.#...', '###..', '.#...', '.#...', '.#...', '.#...'],
  g: ['.....', '.####', '#...#', '#...#', '.####', '....#', '.###.'],
  h: ['#....', '#....', '####.', '#...#', '#...#', '#...#', '#...#'],
  i: ['..#..', '.....', '.##..', '..#..', '..#..', '..#..', '.###.'],
  l: ['.##..', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  m: ['.....', '##.#.', '#.#.#', '#.#.#', '#.#.#', '#.#.#', '#.#.#'],
  n: ['.....', '####.', '#...#', '#...#', '#...#', '#...#', '#...#'],
  o: ['.....', '.###.', '#...#', '#...#', '#...#', '#...#', '.###.'],
  p: ['.....', '####.', '#...#', '#...#', '####.', '#....', '#....'],
  r: ['.....', '#.##.', '##...', '#....', '#....', '#....', '#....'],
  s: ['.....', '.####', '#....', '.###.', '....#', '....#', '####.'],
  t: ['.#...', '.#...', '###..', '.#...', '.#...', '.#...', '..##.'],
  u: ['.....', '#...#', '#...#', '#...#', '#...#', '#...#', '.####'],
  v: ['.....', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  w: ['.....', '#...#', '#...#', '#...#', '#.#.#', '#.#.#', '.#.#.'],
  x: ['.....', '#...#', '.#.#.', '..#..', '..#..', '.#.#.', '#...#'],
  _: ['.....', '.....', '.....', '.....', '.....', '.....', '#####'],
};

function parseBackground(background: GuideBackground): Color {
  if (background === 'transparent') return [0, 0, 0, 0];
  if (!/^#[0-9a-fA-F]{6}$/.test(background)) {
    throw new WorkspaceError('WORKSPACE_INVALID', 'guide background must be "transparent" or "#rrggbb"', { background });
  }
  return [
    Number.parseInt(background.slice(1, 3), 16),
    Number.parseInt(background.slice(3, 5), 16),
    Number.parseInt(background.slice(5, 7), 16),
    255,
  ];
}

function setPixel(rgba: Uint8Array, width: number, height: number, x: number, y: number, color: Color): void {
  if (x < 0 || y < 0 || x >= width || y >= height) return;
  const at = (y * width + x) * 4;
  rgba[at] = color[0];
  rgba[at + 1] = color[1];
  rgba[at + 2] = color[2];
  rgba[at + 3] = color[3];
}

function drawRectOutline(
  rgba: Uint8Array,
  width: number,
  height: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: Color,
): void {
  for (let x = x0; x <= x1; x += 1) {
    setPixel(rgba, width, height, x, y0, color);
    setPixel(rgba, width, height, x, y1, color);
  }
  for (let y = y0; y <= y1; y += 1) {
    setPixel(rgba, width, height, x0, y, color);
    setPixel(rgba, width, height, x1, y, color);
  }
}

function drawCross(rgba: Uint8Array, width: number, height: number, cx: number, cy: number, radius: number, color: Color): void {
  for (let offset = -radius; offset <= radius; offset += 1) {
    setPixel(rgba, width, height, cx + offset, cy, color);
    setPixel(rgba, width, height, cx, cy + offset, color);
  }
}

function drawLabel(
  rgba: Uint8Array,
  width: number,
  height: number,
  text: string,
  originX: number,
  originY: number,
  color: Color,
  scale = 1,
): void {
  let cursorX = originX;
  for (const char of text) {
    const glyph = FONT_5X7[char];
    if (glyph !== undefined) {
      for (let row = 0; row < glyph.length; row += 1) {
        const line = glyph[row]!;
        for (let column = 0; column < line.length; column += 1) {
          if (line[column] !== '#') continue;
          for (let dy = 0; dy < scale; dy += 1) {
            for (let dx = 0; dx < scale; dx += 1) {
              setPixel(rgba, width, height, cursorX + column * scale + dx, originY + row * scale + dy, color);
            }
          }
        }
      }
    }
    cursorX += 6 * scale;
  }
}

function legendWidth(scale: number): number {
  return (LEGEND_LEFT_PAD + LEGEND_SWATCH_WIDTH + LEGEND_SWATCH_GAP + LEGEND_TEXT_COLUMNS + LEGEND_RIGHT_PAD) * scale;
}

function drawSlotLegend(
  rgba: Uint8Array,
  width: number,
  height: number,
  mapSize: number,
  scale: number,
): void {
  for (let index = 0; index < EQUIPMENT_SLOTS.length; index += 1) {
    const slot = EQUIPMENT_SLOTS[index]!;
    const color = SLOT_COLORS[slot];
    const rowY = index * LEGEND_ROW_HEIGHT * scale;
    const swatchX = mapSize + LEGEND_LEFT_PAD * scale;
    const swatchY = rowY + scale;
    for (let dy = 0; dy < LEGEND_SWATCH_HEIGHT * scale; dy += 1) {
      for (let dx = 0; dx < LEGEND_SWATCH_WIDTH * scale; dx += 1) {
        setPixel(rgba, width, height, swatchX + dx, swatchY + dy, color);
      }
    }
    const textX = mapSize + (LEGEND_LEFT_PAD + LEGEND_SWATCH_WIDTH + LEGEND_SWATCH_GAP) * scale;
    drawLabel(rgba, width, height, slot, textX, rowY, color, scale);
  }
}

function renderWhitebox(
  source: Uint8ClampedArray,
  background: Color,
  scale: number,
  dim: boolean,
  canvasWidth = 64 * scale,
  canvasHeight = 64 * scale,
): Uint8Array {
  const rgba = new Uint8Array(canvasWidth * canvasHeight * 4);
  if (background[3] !== 0) {
    for (let offset = 0; offset < rgba.length; offset += 4) {
      rgba[offset] = background[0];
      rgba[offset + 1] = background[1];
      rgba[offset + 2] = background[2];
      rgba[offset + 3] = background[3];
    }
  }
  for (let y = 0; y < 64; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      const at = (y * 64 + x) * 4;
      if (source[at + 3] === 0) continue;
      const r = dim ? source[at]! >> 1 : source[at]!;
      const g = dim ? source[at + 1]! >> 1 : source[at + 1]!;
      const b = dim ? source[at + 2]! >> 1 : source[at + 2]!;
      for (let dy = 0; dy < scale; dy += 1) {
        for (let dx = 0; dx < scale; dx += 1) {
          const targetAt = ((y * scale + dy) * canvasWidth + x * scale + dx) * 4;
          rgba[targetAt] = r;
          rgba[targetAt + 1] = g;
          rgba[targetAt + 2] = b;
          rgba[targetAt + 3] = source[at + 3]!;
        }
      }
    }
  }
  return rgba;
}

function anchorCenter(anchor: readonly [number, number], scale: number): readonly [number, number] {
  return [
    (32 + anchor[0]) * scale + Math.floor(scale / 2),
    (50 + anchor[1]) * scale + Math.floor(scale / 2),
  ];
}

function toGuideImage(name: string, width: number, height: number, rgba: Uint8Array): GuideImage {
  return { name, width, height, rgba, png: encodePng(width, height, rgba) };
}

function buildCharacterPrompt(): PromptTemplate {
  const slotRows = EQUIPMENT_SLOTS.map((slot) => {
    const region = SLOT_REGIONS[slot];
    return `| \`${slot}\` | ${region.x0} | ${region.y0} | ${region.x1} | ${region.y1} |`;
  });
  const layerRows = LAYER_GROUPS.map((layer) => {
    const variants = ['default', ...REQUIRED_LAYER_POSES[layer]];
    return `| \`${layer}\` | ${variants.map((variant) => `\`${variant}\``).join(', ')} |`;
  });
  const defaultOnlySlots = EQUIPMENT_SLOTS
    .filter((slot) => REQUIRED_LAYER_POSES[SLOT_LAYER[slot]].length === 0)
    .map((slot) => `\`${slot}\``)
    .join(', ');

  const lines = [
    '## Goal',
    '',
    'Create one original 64x64 pixel-art character variant for pxs-gen/2.0 on the humanoid-64 base rig.',
    '',
    '## Canvas and background',
    '',
    '- Canvas: exactly 64x64 pixels, single standing frame.',
    '- Ground line: groundY 50; standing pixels rest just above the ground line.',
    '- Background: transparent or one solid key color chosen by the user; no scenery, no texture, no vignette.',
    '- Edges: nearest-neighbor hard edges on whole pixels; no anti-aliasing, no blur, no soft brush.',
    '',
    '## Proportions',
    '',
    '- 3/4 right-facing chibi proportions.',
    '- Body guide box: 32x32 pixels at [16, 18] (x 16..47, y 18..49).',
    '- Standing height: 24 pixels.',
    '- Keep the silhouette centered over the body guide box with the feet on the ground line.',
    '',
    '## Slot regions',
    '',
    'Each slot paints only inside its inclusive canvas rectangle (x0..x1, y0..y1):',
    '',
    '| Slot | x0 | y0 | x1 | y1 |',
    '| --- | --- | --- | --- | --- |',
    ...slotRows,
    '',
    '- Inside the torso band (y >= 34, x 26..37) chest owns pixels ahead of helmet and hair.',
    '- Hair imports clear the face/eyes window (x 29..36, y 30..34) by default.',
    '',
    '## Palette rules',
    '',
    '- Use 3-tone or 6-tone color ramps with strictly increasing luma from dark to light.',
    '- One dominant ramp per slot; keep secondary accents inside the same slot.',
    '- No gradients, no alpha blending, no semi-transparent pixels; draw opaque pixels only.',
    '',
    '## Pose-variant matrix',
    '',
    'Each layer lists the variants required by REQUIRED_LAYER_POSES in addition to `default`:',
    '',
    '| Layer | Required variants |',
    '| --- | --- |',
    ...layerRows,
    '',
    `Every supplied slot must include \`default\` plus every listed variant of its layer. Slots that can be supplied with \`default\` only: ${defaultOnlySlots}.`,
    '',
    '## Negative constraints',
    '',
    '- No text, no watermark, no logo, no signature.',
    '- No shadow on the background and no glow outside the silhouette.',
    '- No cropped pixels at the canvas edge.',
    '- No third-party characters, trademarks or copied designs.',
    '',
    '## Output checklist',
    '',
    '- One 64x64 PNG per slot, or one 64x64 sheet containing the whole character.',
    '- Every supplied slot respects the slot regions table, palette rules and pose-variant matrix.',
    '- Convert with `pxs-gen import ./my-hero --parts hair=./hair.png --out ./trial/character.json`, then validate the converted output with `pxs-gen validate ./trial --strict`.',
    '- When one full-character image is supplied per slot, add `--fit` to standardize the 24 px silhouette resting on groundY 50.',
  ];
  return {
    schema: 'pxs-gen/prompt-template/1',
    subject: 'character',
    text: `${lines.join('\n')}\n`,
  };
}

export function buildCharacterGuide(options: { background: GuideBackground; scale?: number }): CharacterGuide {
  const scale = options.scale ?? 4;
  if (!Number.isSafeInteger(scale) || scale < 1 || scale > 8) {
    throw new WorkspaceError('WORKSPACE_INVALID', 'guide scale must be an integer between 1 and 8', { scale });
  }
  const background = parseBackground(options.background);
  const size = 64 * scale;
  const whiteboxFrame = compileV2Character(createHumanoid64WhiteboxBundle()).frames['idle']!.frames[0]!;
  const whiteboxRgba = renderWhitebox(whiteboxFrame.rgba, background, scale, false);

  const regionsWidth = size + legendWidth(scale);
  const regionsRgba = renderWhitebox(whiteboxFrame.rgba, background, scale, true, regionsWidth, size);
  for (const slot of EQUIPMENT_SLOTS) {
    const region = SLOT_REGIONS[slot];
    const color = SLOT_COLORS[slot];
    const left = region.x0 * scale;
    const top = region.y0 * scale;
    const right = (region.x1 + 1) * scale - 1;
    const bottom = (region.y1 + 1) * scale - 1;
    drawRectOutline(regionsRgba, regionsWidth, size, left, top, right, bottom, color);
    const [cx, cy] = anchorCenter(SLOT_ANCHORS[slot], scale);
    drawCross(regionsRgba, regionsWidth, size, cx, cy, Math.max(1, Math.floor(scale / 2)), color);
  }
  drawSlotLegend(regionsRgba, regionsWidth, size, size, scale);

  const gridRgba = renderWhitebox(whiteboxFrame.rgba, background, scale, false);
  if (scale > 1) {
    for (let cell = 1; cell < 64; cell += 1) {
      const position = cell * scale;
      for (let offset = 0; offset < size; offset += 1) {
        setPixel(gridRgba, size, size, position, offset, GRID_COLOR);
        setPixel(gridRgba, size, size, offset, position, GRID_COLOR);
      }
    }
  }
  for (let x = 0; x < size; x += 1) {
    setPixel(gridRgba, size, size, x, GROUND_Y * scale, GROUND_COLOR);
  }
  const bodyLeft = BODY_GUIDE_ORIGIN[0] * scale;
  const bodyTop = BODY_GUIDE_ORIGIN[1] * scale;
  drawRectOutline(
    gridRgba,
    size,
    size,
    bodyLeft,
    bodyTop,
    bodyLeft + BODY_GUIDE_SIZE * scale - 1,
    bodyTop + BODY_GUIDE_SIZE * scale - 1,
    BODY_GUIDE_COLOR,
  );
  for (const anchor of Object.values(SLOT_ANCHORS)) {
    const [cx, cy] = anchorCenter(anchor, scale);
    drawCross(gridRgba, size, size, cx, cy, Math.max(1, Math.floor(scale / 2)), ANCHOR_COLOR);
  }

  return {
    images: [
      toGuideImage('character-whitebox.png', size, size, whiteboxRgba),
      toGuideImage('character-slot-regions.png', regionsWidth, size, regionsRgba),
      toGuideImage('character-anchor-grid.png', size, size, gridRgba),
    ],
    prompt: buildCharacterPrompt(),
  };
}

function layerLegendWidth(): number {
  let width = LEGEND_LEFT_PAD + LEGEND_RIGHT_PAD;
  for (const layer of LAYER_GROUPS) {
    width += LEGEND_SWATCH_WIDTH + LEGEND_SWATCH_GAP + layer.length * 6;
  }
  return width + LAYER_LEGEND_GAP * (LAYER_GROUPS.length - 1);
}

function drawLayerLegend(
  rgba: Uint8Array,
  width: number,
  height: number,
  top: number,
): void {
  let cursorX = LEGEND_LEFT_PAD;
  for (const layer of LAYER_GROUPS) {
    const color = LAYER_KEY_COLORS[layer];
    for (let dy = 0; dy < LEGEND_SWATCH_HEIGHT; dy += 1) {
      for (let dx = 0; dx < LEGEND_SWATCH_WIDTH; dx += 1) {
        setPixel(rgba, width, height, cursorX + dx, top + 1 + dy, color);
      }
    }
    drawLabel(rgba, width, height, layer, cursorX + LEGEND_SWATCH_WIDTH + LEGEND_SWATCH_GAP, top, color, 1);
    cursorX += LEGEND_SWATCH_WIDTH + LEGEND_SWATCH_GAP + layer.length * 6 + LAYER_LEGEND_GAP;
  }
}

function renderBaseLayerSilhouettes(): Readonly<Record<LayerGroup, Uint8Array>> {
  const palette = createHumanoid64WhiteboxBundle().palette;
  const silhouettes = {} as Record<LayerGroup, Uint8Array>;
  for (const layer of LAYER_GROUPS) {
    const scene: V2ScenePart[] = [];
    for (const slot of BODY_SLOTS) {
      if (BODY_LAYER[slot] !== layer) continue;
      const part = HUMANOID_64_BASE.bodyParts[slot];
      scene.push({
        slot,
        part,
        layer,
        isBase: true,
        raster: part.raster.default,
        dx: 0,
        dy: 0,
        requestedPose: 'default',
        resolvedPose: 'default',
        fallbackSource: 'base',
        sourcePath: `/base/bodyParts/${slot}`,
        noOutline: part.noOutline === true,
      });
    }
    const transforms = {} as Record<LayerGroup, V2LayerTransform>;
    for (const group of LAYER_GROUPS) {
      transforms[group] = { dx: 0, dy: 0, variant: 'default', hidden: group !== layer, partOverride: null };
    }
    const composed = composeV2Frame(scene, transforms, palette);
    const silhouette = new Uint8Array(64 * 64);
    for (let index = 0; index < silhouette.length; index += 1) {
      if (composed.rgba[index * 4 + 3]! > 0) silhouette[index] = 1;
    }
    silhouettes[layer] = silhouette;
  }
  return silhouettes;
}

function buildActionPrompt(options: {
  actionId: string;
  name: string;
  frames: number;
  loop: boolean;
  masks: boolean;
}): PromptTemplate {
  const { actionId, name, frames, loop, masks } = options;
  const layerRows = LAYER_GROUPS.map((layer) => {
    const variants = ['default', ...REQUIRED_LAYER_POSES[layer]];
    return `| \`${layer}\` | ${variants.map((variant) => `\`${variant}\``).join(', ')} |`;
  });
  const poseRows = POSE_VARIANTS.map((pose) => `- \`${pose}\`: ${POSE_DESCRIPTIONS[pose]}.`);
  const colorKeyLines = masks
    ? [
        'Match the optional mask guide so each pixel belongs to one layer:',
        '',
        ...LAYER_GROUPS.map((layer) => `- \`${layer}\`: \`${LAYER_KEY_HEX[layer]}\``),
        '',
        '- Background: transparent or one solid key color chosen by the user; no other pixels.',
        '',
      ]
    : [];
  const checklistLines = [
    `- One ${frames} x 1 PNG spritesheet with ${frames} frames, each cell 64x64.`,
    '- Every frame respects the ground line, the closed pose rules, the palette and the negative constraints.',
  ];
  if (masks) {
    checklistLines.push('- Optional mask sheet uses only the nine layer color keys above plus the background color.');
  }
  checklistLines.push(
    `- Slice the sheet${masks ? ' (with \`--mask\` when a mask sheet is supplied)' : ''} with \`pxs-gen slice\`, then validate the emitted extension with \`pxs-gen validate --strict\`.`,
  );
  const lines = [
    '## Goal',
    '',
    `Create one original ${frames}-frame ${frames} x 1 spritesheet (each cell 64x64) for the \`${actionId}\` action on the humanoid-64 base rig in pxs-gen/2.0.`,
    'Keep the same character silhouette, proportions and palette as the whitebox guide sheet.',
    '',
    '## Canvas and grid',
    '',
    `- Sheet: exactly ${frames} x 1 cells, each cell 64x64 pixels, read left to right (row-major).`,
    '- Ground line: groundY 50 in every cell; standing pixels rest just above the ground line.',
    '- Background: transparent or one solid key color chosen by the user; no scenery, no texture, no vignette.',
    '- Edges: nearest-neighbor hard edges on whole pixels; no anti-aliasing, no blur, no soft brush.',
    '- The guide strip shows the idle frame repeated in every cell with cell borders, the ground line and SLOT_ANCHORS crosses.',
    '',
    '## Motion brief',
    '',
    `- name: ${name}`,
    `- frames: ${frames}`,
    `- loop: ${loop ? 'true' : 'false'}`,
    '',
    ...(masks ? ['## Layer color key', '', ...colorKeyLines] : []),
    '## Pose rules',
    '',
    'These 14 closed PoseVariant ids are the only pose ids allowed; do not invent new pose ids:',
    '',
    ...poseRows,
    '',
    'Required variants per layer from REQUIRED_LAYER_POSES (in addition to `default`):',
    '',
    '| Layer | Allowed variants |',
    '| --- | --- |',
    ...layerRows,
    '',
    '- Per-frame whole-body offset: `dx/dy` within `[-8, 8]` pixels around the groundY 50 anchor.',
    '- Keep each layer inside its own silhouette and keep the head, torso, arms and legs attached between frames.',
    '',
    '## Negative constraints',
    '',
    '- No text, no watermark, no logo, no signature.',
    '- No shadow on the background and no glow outside the silhouette.',
    '- No cropped pixels at the canvas edge.',
    '- No anti-aliasing, gradients or semi-transparent pixels.',
    '- No poses outside the closed 14 PoseVariant ids.',
    '- No third-party characters, trademarks or copied designs.',
    '',
    '## Output checklist',
    '',
    ...checklistLines,
  ];
  return {
    schema: 'pxs-gen/prompt-template/1',
    subject: 'action',
    text: `${lines.join('\n')}\n`,
  };
}

export function buildActionGuide(options: {
  actionId: string;
  name: string;
  frames: number;
  background: GuideBackground;
  masks: boolean;
  loop?: boolean;
}): ActionGuide {
  const { actionId, name, frames, masks } = options;
  const loop = options.loop ?? false;
  if (!ACTION_ID_PATTERN.test(actionId) || (PRESET_ACTION_IDS as readonly string[]).includes(actionId)) {
    throw new WorkspaceError(
      'WORKSPACE_INVALID',
      'action id must match ^[a-z][a-z0-9_]{0,31}$ and must not be a preset id',
      { actionId },
    );
  }
  if (name.trim().length === 0) {
    throw new WorkspaceError('WORKSPACE_INVALID', 'action name must not be empty', { name });
  }
  if (!Number.isSafeInteger(frames) || frames < 1 || frames > 16) {
    throw new WorkspaceError('WORKSPACE_INVALID', 'action guide frames must be an integer between 1 and 16', { frames });
  }
  const background = parseBackground(options.background);
  const stripWidth = frames * ACTION_CELL_SIZE;
  const whiteboxFrame = compileV2Character(createHumanoid64WhiteboxBundle()).frames['idle']!.frames[0]!;
  const cellRgba = renderWhitebox(whiteboxFrame.rgba, background, ACTION_SCALE, false);

  const gridRgba = new Uint8Array(stripWidth * ACTION_GRID_HEIGHT * 4);
  const rowBytes = ACTION_CELL_SIZE * 4;
  for (let cell = 0; cell < frames; cell += 1) {
    const cellOffsetX = cell * ACTION_CELL_SIZE;
    for (let row = 0; row < ACTION_GRID_HEIGHT; row += 1) {
      const from = row * rowBytes;
      const to = (row * stripWidth + cellOffsetX) * 4;
      gridRgba.set(cellRgba.subarray(from, from + rowBytes), to);
    }
  }
  for (let cell = 0; cell < frames; cell += 1) {
    const x0 = cell * ACTION_CELL_SIZE;
    drawRectOutline(
      gridRgba,
      stripWidth,
      ACTION_GRID_HEIGHT,
      x0,
      0,
      x0 + ACTION_CELL_SIZE - 1,
      ACTION_GRID_HEIGHT - 1,
      GRID_COLOR,
    );
  }
  for (let x = 0; x < stripWidth; x += 1) {
    setPixel(gridRgba, stripWidth, ACTION_GRID_HEIGHT, x, GROUND_Y * ACTION_SCALE, GROUND_COLOR);
  }
  for (let cell = 0; cell < frames; cell += 1) {
    const cellOffsetX = cell * ACTION_CELL_SIZE;
    for (const anchor of Object.values(SLOT_ANCHORS)) {
      const [cx, cy] = anchorCenter(anchor, ACTION_SCALE);
      drawCross(gridRgba, stripWidth, ACTION_GRID_HEIGHT, cellOffsetX + cx, cy, 2, ANCHOR_COLOR);
    }
  }

  const images: GuideImage[] = [
    toGuideImage(`action-${actionId}-grid.png`, stripWidth, ACTION_GRID_HEIGHT, gridRgba),
  ];

  if (masks) {
    const legendHeight = LEGEND_ROW_HEIGHT;
    const masksWidth = Math.max(stripWidth, layerLegendWidth());
    const masksHeight = ACTION_GRID_HEIGHT + legendHeight;
    const masksRgba = new Uint8Array(masksWidth * masksHeight * 4);
    if (background[3] !== 0) {
      for (let offset = 0; offset < masksRgba.length; offset += 4) {
        masksRgba[offset] = background[0];
        masksRgba[offset + 1] = background[1];
        masksRgba[offset + 2] = background[2];
        masksRgba[offset + 3] = background[3];
      }
    }
    const silhouettes = renderBaseLayerSilhouettes();
    for (let cell = 0; cell < frames; cell += 1) {
      const cellOffsetX = cell * ACTION_CELL_SIZE;
      for (const layer of LAYER_GROUPS) {
        const silhouette = silhouettes[layer];
        const color = LAYER_KEY_COLORS[layer];
        for (let y = 0; y < 64; y += 1) {
          for (let x = 0; x < 64; x += 1) {
            if (silhouette[y * 64 + x] !== 1) continue;
            for (let dy = 0; dy < ACTION_SCALE; dy += 1) {
              for (let dx = 0; dx < ACTION_SCALE; dx += 1) {
                setPixel(
                  masksRgba,
                  masksWidth,
                  masksHeight,
                  cellOffsetX + x * ACTION_SCALE + dx,
                  y * ACTION_SCALE + dy,
                  color,
                );
              }
            }
          }
        }
      }
    }
    drawLayerLegend(masksRgba, masksWidth, masksHeight, ACTION_GRID_HEIGHT);
    images.push(toGuideImage(`action-${actionId}-masks.png`, masksWidth, masksHeight, masksRgba));
  }

  return {
    images,
    prompt: buildActionPrompt({ actionId, name, frames, loop, masks }),
  };
}
