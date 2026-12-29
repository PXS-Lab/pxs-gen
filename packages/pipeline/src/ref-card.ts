/**
 * NB3 ref-card composer API + Dual-Channel Mode A/B prompt templates.
 *
 * Composes RGBA virtual grids (from PixelAlchemist / NB3 assets) onto #FF00FF
 * cards, upscales nearest-neighbor (>=10x), and emits `ref2.meta.json` metadata.
 */

import { encodePng } from './png.ts';

export type ArchetypeId = 'chibi_24' | 'chibi_32' | 'cozy_48' | 'studio_64' | 'heroic_128' | 'heroic_256' | 'side_chibi_64' | 'quad_pet_64';
export type PartKind = 'helm' | 'weapon' | 'shield' | 'cape' | 'generic';
export type RgbTuple = readonly [number, number, number];

export interface RgbaGrid {
  width: number;
  height: number;
  rgba: Uint8Array;
}

export interface FaceBudget {
  id: ArchetypeId;
  cell: number;
  grid1x2?: readonly [number, number];
  grid1x4: readonly [number, number];
  grid2x4?: readonly [number, number];
  proportions: string;
  faceRule: string;
}

export const HEROIC_128_2X4_SLOTS = {
  grid: [320, 240] as const,
  centers: [40, 120, 200, 280] as const,
  rowBaseY: [108, 228] as const,
  xBounds: [0, 80, 160, 240, 320] as const,
  yBounds: [0, 120, 240] as const,
} as const;

export const HEROIC_256_1X2_SLOTS = {
  grid: [288, 216] as const,
  centers: [72, 216] as const,
  baseY: 196,
  xBounds: [0, 144, 288] as const,
} as const;

export const FACE_BUDGET: Record<ArchetypeId, FaceBudget> = {
  chibi_24: { id: 'chibi_24', cell: 24, grid1x4: [72, 40], grid2x4: [78, 58], proportions: '~1.7-head micro chibi (~17-19 virtual pixel blocks tall, head ~9 blocks wide on a 72x40 1x4 grid or 78x58 2x4 grid)', faceRule: 'Clean 1x2 vertical dark pixel eyes + optional 1px blush. NO white sclera, NO eyebrows, NO mouth.' },
  chibi_32: { id: 'chibi_32', cell: 32, grid1x4: [96, 54], grid2x4: [104, 78], proportions: '~1.8-head ultra-cute chibi (~23-26 virtual pixel blocks tall, head ~11 blocks wide on a 96x54 1x4 grid or 104x78 2x4 grid)', faceRule: 'Clean 1x2 vertical dark pixel eyes + tiny 1px cheek blush only. NO white sclera, NO eyebrows, NO mouth.' },
  cozy_48: { id: 'cozy_48', cell: 48, grid1x4: [128, 72], grid2x4: [140, 105], proportions: '~2.2-head cozy indie RPG (~34-37 virtual pixel blocks tall, head ~13 blocks wide on a 128x72 1x4 grid or 140x105 2x4 grid)', faceRule: 'Clean 1x2 vertical dark pixel eyes (+ optional 1px blush). NO white sclera, NO thick eyebrows, NO cartoon mouth.' },
  studio_64: { id: 'studio_64', cell: 64, grid1x4: [160, 90], grid2x4: [180, 135], proportions: '~2.7-head lush studio RPG (~54-59 virtual pixel blocks tall, head ~17-19 blocks wide on a 160x90 1x4 grid, 180x135 2x4 grid, or exact 64x64 ref1)', faceRule: 'Expressive jewel 2x3 colored pixel eyes (dark top lash + colored iris + crisp 1px white specular catchlight) framed by cheek side-locks, soft colored closed 1px outline; ZERO cartoon mouth line, ZERO heavy eyebrows, NEVER simplify to 1x2 dot eyes.' },
  heroic_128: { id: 'heroic_128', cell: 128, grid1x4: [256, 144], grid2x4: HEROIC_128_2X4_SLOTS.grid, proportions: '~3.7-head tall heroic HD tactical pixel (~86-90 virtual pixel blocks tall, head ~21 blocks wide on a 256x144 1x4 grid or 320x240 2x4 grid)', faceRule: 'Clean HD pixel anime eyes, delicate eyebrows, and subtle composed mouth; crisp armor/garment folds.' },
  heroic_256: { id: 'heroic_256', cell: 256, grid1x2: HEROIC_256_1X2_SLOTS.grid, grid1x4: [512, 288], proportions: '~3.7-head fine-pixel anime portrait sprite (~170-178 virtual pixel blocks tall, head ~42 blocks wide on a 288x216 1x2 grid or 512x288 1x4 grid)', faceRule: 'High-detail fine-pixel anime eyes (multi-tone iris, crisp lashes, white specular catchlight), delicate eyebrows, subtle composed mouth, and crisp 1px closed outline around hair strands and garment folds.' },
  side_chibi_64: { id: 'side_chibi_64', cell: 64, grid1x4: [192, 108], proportions: '~1.8-head super-deformed 2D side-scroller chibi (~54-58 virtual pixel blocks tall, huge wide head = 50% height, slim narrow body, chubby rounded hands, flat horizontal shoes on a 192x108 1x4 grid)', faceRule: 'Bright porcelain skin with soft rosy cheeks, big glossy anime eyes with white specular shine, tiny cute 1-2px neutral closed dot mouth (NO wide teeth grin!), glossy horizontal hair highlight band, crisp 1px PURE SOLID BLACK (#000000) outer outline around all hair, head, hands, body & shoes.' },
  quad_pet_64: { id: 'quad_pet_64', cell: 64, grid1x4: [200, 150], grid2x4: [200, 150], proportions: '~2-head stylized quadruped companion (~30-40 virtual pixel blocks wide, ~24-32 blocks tall on a 200x150 2x4 grid; compact rounded body, snout, four short legs, tail)', faceRule: 'Cute animal face: solid dark pixel eyes with 1px white catchlight, small dark nose, optional rosy cheek blush. NO humanoid face proportions, NO hair.' },
};

export const LIMB_COLORS = { rightNear: [232, 232, 236], leftFar: [70, 78, 92], mid: [150, 150, 156], outline: [0, 0, 0], background: [255, 0, 255] } as const;
export const LIMB_HEX = { rightNear: '#e8e8ec', leftFar: '#464e5c', mid: '#96969c', outline: '#000000', background: '#ff00ff' } as const;

interface CardGeometry {
  footY: number;
  centers: readonly number[];
  baseY: number;
  centers1x2?: readonly number[];
  baseY1x2?: number;
  centers2x4?: readonly number[];
  rowBaseY?: readonly number[];
}

const CARD_GEOMETRY: Record<ArchetypeId, CardGeometry> = {
  chibi_24: { footY: 20, centers: [10, 27, 44, 61], baseY: 34, centers2x4: [10, 29, 48, 67], rowBaseY: [25, 54] },
  chibi_32: { footY: 27, centers: [13, 36, 59, 82], baseY: 46, centers2x4: [14, 39, 64, 89], rowBaseY: [35, 73] },
  cozy_48: { footY: 40, centers: [17, 48, 79, 110], baseY: 58, centers2x4: [18, 53, 88, 123], rowBaseY: [48, 100] },
  studio_64: { footY: 58, centers: [20, 60, 100, 140], baseY: 75, centers2x4: [23, 68, 113, 158], rowBaseY: [60, 127] },
  heroic_128: { footY: 110, centers: [33, 96, 160, 223], baseY: 127, centers2x4: HEROIC_128_2X4_SLOTS.centers, rowBaseY: HEROIC_128_2X4_SLOTS.rowBaseY },
  heroic_256: { footY: 220, centers: [66, 192, 320, 446], baseY: 254, centers1x2: HEROIC_256_1X2_SLOTS.centers, baseY1x2: HEROIC_256_1X2_SLOTS.baseY },
  side_chibi_64: { footY: 59, centers: [24, 72, 120, 168], baseY: 92 },
  quad_pet_64: { footY: 51, centers: [25, 75, 125, 175], baseY: 62, centers2x4: [25, 75, 125, 175], rowBaseY: [62, 137] },
};

export interface PartStickerSpec { id: string; kind: PartKind; view?: string; }

export interface RefCardMeta {
  schemaVersion: 'pxs-ref/1';
  kind: 'ref1' | 'ref2-action' | 'ref2-part';
  mode: 'ref1' | 'action' | 'part';
  archetype: ArchetypeId;
  cell: number;
  footY: number;
  grid: { width: number; height: number };
  scale: number;
  width: number;
  height: number;
  layout?: '1x2' | '1x4' | '2x4' | 'part-1x4';
  actionId?: string;
  frames?: number;
  centers?: readonly number[];
  baseY?: number;
  rowBaseY?: readonly number[];
  parts?: Array<{ id: string; kind: string; slot: number; view: string }>;
  limbColors?: typeof LIMB_HEX;
  background: '#ff00ff';
  faceBudget: FaceBudget;
}

export interface RefCardOutput {
  png: Uint8Array;
  image: { width: number; height: number; rgba: Uint8Array };
  meta: RefCardMeta;
}

function renderCardImage(grid: RgbaGrid, scale: number): RgbaGrid {
  if (grid.rgba.length !== grid.width * grid.height * 4) throw new Error('grid rgba length mismatch');
  const width = grid.width * scale;
  const height = grid.height * scale;
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const s = (Math.floor(y / scale) * grid.width + Math.floor(x / scale)) * 4;
      const d = (y * width + x) * 4;
      const a = grid.rgba[s + 3] / 255;
      rgba[d] = Math.round(grid.rgba[s] * a + 255 * (1 - a));
      rgba[d + 1] = Math.round(grid.rgba[s + 1] * a);
      rgba[d + 2] = Math.round(grid.rgba[s + 2] * a + 255 * (1 - a));
      rgba[d + 3] = 255;
    }
  }
  return { width, height, rgba };
}

function checkGrid(grid: RgbaGrid, expected: readonly [number, number], label: string): void {
  if (grid.width !== expected[0] || grid.height !== expected[1]) {
    throw new Error(`${label} grid must be ${expected[0]}x${expected[1]}, got ${grid.width}x${grid.height}`);
  }
}

function outputFromGrid(
  image: RgbaGrid,
  meta: Omit<RefCardMeta, 'width' | 'height'>,
): RefCardOutput {
  return {
    png: encodePng(image.width, image.height, image.rgba),
    image,
    meta: { ...meta, width: image.width, height: image.height },
  };
}

export interface ComposeRef1Options {
  archetype?: ArchetypeId;
  grid: RgbaGrid;
  scale?: number;
}

/** Composes a square RGBA style-master grid onto a flat #FF00FF ref1 card. */
export function composeRef1Card(options: ComposeRef1Options): RefCardOutput {
  const archetype = options.archetype ?? 'studio_64';
  const { grid } = options;
  if (grid.width !== grid.height) throw new Error('ref1 grid must be square');
  const scale = options.scale ?? Math.max(10, Math.round(1024 / grid.width));
  const image = renderCardImage(grid, scale);
  return outputFromGrid(image, {
    schemaVersion: 'pxs-ref/1', kind: 'ref1', mode: 'ref1', archetype,
    cell: grid.width, footY: CARD_GEOMETRY[archetype].footY,
    grid: { width: grid.width, height: grid.height }, scale,
    background: '#ff00ff', faceBudget: FACE_BUDGET[archetype],
  });
}

export interface ComposeActionOptions {
  archetype?: ArchetypeId;
  actionId?: string;
  layout?: '1x2' | '1x4' | '2x4';
  grid: RgbaGrid;
  scale?: number;
}

/** Composes a 3-greyscale RGBA virtual grid onto a ref2 action card (1x2 4:3, 1x4 16:9, or 2x4 4:3). */
export function composeActionCard(options: ComposeActionOptions): RefCardOutput {
  const archetype = options.archetype ?? 'studio_64';
  const layout = options.layout ?? '1x4';
  if (archetype === 'quad_pet_64' && layout !== '2x4') throw new Error(`layout ${layout} is unsupported for archetype quad_pet_64 (use 2x4)`);
  const face = FACE_BUDGET[archetype];
  const geom = CARD_GEOMETRY[archetype];
  const expected = layout === '2x4' ? face.grid2x4 : layout === '1x2' ? face.grid1x2 : face.grid1x4;
  if (!expected) throw new Error(`layout ${layout} is unsupported for archetype ${archetype}`);
  checkGrid(options.grid, expected, `action ${layout}`);
  const scale = options.scale ?? (archetype === 'heroic_256' && layout === '1x4' ? 8 : Math.max(10, Math.round(1920 / expected[0])));
  const image = renderCardImage(options.grid, scale);
  return outputFromGrid(image, {
    schemaVersion: 'pxs-ref/1', kind: 'ref2-action', mode: 'action', archetype,
    cell: face.cell, footY: geom.footY, grid: { width: expected[0], height: expected[1] }, scale,
    layout, actionId: options.actionId ?? 'attack_sword_1', frames: layout === '2x4' ? 8 : layout === '1x2' ? 2 : 4,
    centers: layout === '2x4' ? geom.centers2x4 : layout === '1x2' ? geom.centers1x2 : geom.centers,
    baseY: layout === '1x2' ? geom.baseY1x2 : geom.baseY,
    ...(layout === '2x4' ? { rowBaseY: geom.rowBaseY } : {}),
    ...(archetype === 'quad_pet_64' ? {} : { limbColors: LIMB_HEX }),
    background: '#ff00ff', faceBudget: face,
  });
}

export interface ComposePartOptions {
  archetype?: ArchetypeId;
  grid: RgbaGrid;
  parts?: PartStickerSpec[];
  scale?: number;
}

/** Composes a zero-occlusion 1x4 RGBA part-sticker grid onto a ref2 part card. */
export function composePartCard(options: ComposePartOptions): RefCardOutput {
  const archetype = options.archetype ?? 'studio_64';
  const face = FACE_BUDGET[archetype];
  const geom = CARD_GEOMETRY[archetype];
  checkGrid(options.grid, face.grid1x4, 'part 1x4');
  const parts = options.parts ?? [];
  if (parts.length > 4) throw new Error('part card supports at most 4 sticker slots');
  const scale = options.scale ?? Math.max(10, Math.round(1920 / face.grid1x4[0]));
  const image = renderCardImage(options.grid, scale);
  return outputFromGrid(image, {
    schemaVersion: 'pxs-ref/1', kind: 'ref2-part', mode: 'part', archetype,
    cell: face.cell, footY: geom.footY, grid: { width: face.grid1x4[0], height: face.grid1x4[1] }, scale,
    layout: 'part-1x4', centers: geom.centers, baseY: geom.baseY,
    parts: parts.map((p, slot) => ({ id: p.id, kind: p.kind, slot, view: p.view ?? 'front' })),
    limbColors: LIMB_HEX, background: '#ff00ff', faceBudget: face,
  });
}

export interface Nb3Settings {
  model: 'gemini-nano-banana-3';
  apiVersion: 'v1beta';
  mimeType: 'image/png';
  background: 'transparent' | 'opaque';
  thinkingLevel: 'medium' | 'high';
  inputResolution: 'ultra_high';
  imageSize: '1K' | '2K' | '4K';
  cliCommand: string;
}

export interface PromptRequest {
  channel: 'A' | 'B';
  kind: 'ref1' | 'action' | 'part';
  archetype: ArchetypeId;
  actionId?: string;
  layout?: '1x2' | '1x4' | '2x4';
  direction?: string;
  backView?: boolean;
  propScope?: 'none' | 'handheld';
  part?: PartKind;
  partId?: string;
  actionLabel?: string;
  background?: 'magenta' | 'transparent';
}

export interface BuiltPrompt {
  channel: 'A' | 'B';
  kind: 'ref1' | 'action' | 'part';
  title: string;
  prompt: string;
  settings: { aspectRatio: string; resolution: string; references: string[]; output: string; nb3: Nb3Settings };
}

const STYLE_RULES_MAGENTA = [
  '100% flat solid pure magenta (#FF00FF) background.',
  'ZERO ground shadow, ZERO anti-aliasing, ZERO blur, ZERO gradients, ZERO text or labels, ZERO grid lines.',
  'Each virtual pixel must be a crisp solid square block with 1px closed dark outline and 3-4 flat shading tones per material, consistent top-left key light.',
].join('\n- ');

const STYLE_RULES_TRANSPARENT = [
  '100% transparent alpha background (RGBA PNG, no solid fill color, no backdrop).',
  'ZERO ground shadow, ZERO anti-aliasing, ZERO blur, ZERO gradients, ZERO text or labels, ZERO grid lines.',
  'Each virtual pixel must be a crisp solid square block with 1px closed dark outline and 3-4 flat shading tones per material, consistent top-left key light.',
].join('\n- ');

function shellQuote(arg: string): string {
  if (/^[A-Za-z0-9._/:=-]+$/.test(arg)) return arg;
  return `'${arg.replaceAll("'", "'\\''")}'`;
}

function buildNb3Settings(
  req: PromptRequest,
  base: { aspectRatio: string; resolution: string; references: string[]; output: string },
  background: 'transparent' | 'opaque',
  cliPromptText: string,
): Nb3Settings {
  const thinkingLevel: 'medium' | 'high' = req.kind === 'ref1' ? 'medium' : 'high';
  const isHeroic4K = req.kind === 'action' && (
    (req.archetype === 'heroic_128' && req.layout === '2x4')
    || (req.archetype === 'heroic_256' && req.layout === '1x4')
  );
  const imageSize: '1K' | '2K' | '4K' = req.kind === 'ref1' ? '1K' : isHeroic4K ? '4K' : '2K';
  const args = [
    'gemini-api', 'image', shellQuote(cliPromptText),
    '-m', 'gemini-nano-banana-3',
    ...base.references.flatMap((ref) => ['-i', shellQuote(ref)]),
    '--aspect-ratio', base.aspectRatio,
    '--image-size', imageSize,
    '--output-mime-type', 'image/png',
    '--thinking-level', thinkingLevel,
    '--input-resolution', 'ultra_high',
    ...(background === 'transparent' ? ['--background', 'transparent'] : []),
    '--out', shellQuote(base.output),
  ];
  return {
    model: 'gemini-nano-banana-3',
    apiVersion: 'v1beta',
    mimeType: 'image/png',
    background,
    thinkingLevel,
    inputResolution: 'ultra_high',
    imageSize,
    cliCommand: args.join(' '),
  };
}

function renderPromptBody(
  req: PromptRequest,
  transparentPrompt: boolean,
): { title: string; prompt: string; baseSettings: { aspectRatio: string; resolution: string; references: string[]; output: string } } {
  const face = FACE_BUDGET[req.archetype];
  const layout = req.layout ?? '1x4';
  const bgPhrase = transparentPrompt
    ? 'fully transparent alpha background (RGBA PNG)'
    : '100% flat solid pure magenta (#FF00FF) background';
  const bgShort = transparentPrompt
    ? 'fully transparent alpha background (RGBA PNG)'
    : '100% flat solid #FF00FF magenta background';
  const haloRule = transparentPrompt
    ? 'ZERO color halo or semi-transparent fringe'
    : 'ZERO magenta halo';
  const gapWord = transparentPrompt ? 'transparent' : 'magenta';
  let title: string;
  let prompt: string;
  let baseSettings: { aspectRatio: string; resolution: string; references: string[]; output: string };

  if (req.kind === 'ref1') {
    title = `ref1 style master — ${req.archetype}`;
    baseSettings = { aspectRatio: '1:1', resolution: '1K', references: [], output: `ref1_${req.archetype}_style_master.png` };
    prompt = [
      `Pure 2D retro pixel-art game character sprite, crisp 1:1 hard-edged pixel blocks on a ${bgPhrase}. ZERO anti-aliasing, ZERO blur, ZERO gradients, ZERO drop shadow, ZERO background props or text.`,
      `Character: original commercial-safe fantasy adventurer with clear silhouette, 3-4 signature colors, readable equipment and no third-party IP resemblance.`,
      `Camera: classic 3/4 hero view, full body, centered with generous ${gapWord} margin.`,
      `Proportions: ${face.proportions}.`,
      `Face rule: ${face.faceRule}`,
      `Pixel craft:\n- ${transparentPrompt ? STYLE_RULES_TRANSPARENT : STYLE_RULES_MAGENTA}`,
    ].join('\n\n');
  } else if (req.kind === 'part') {
    const part = req.part ?? 'generic';
    const partId = req.partId ?? `${part}_sticker`;
    title = `ref2 part sticker — ${part} (${req.archetype})`;
    baseSettings = {
      aspectRatio: '16:9', resolution: '2K', references: ['ref1.png', `ref2_part_${partId}_1x4.png`],
      output: `gen_ref2_part_${partId}_1x4.png`,
    };
    const sepDesc = transparentPrompt ? 'wide transparent separation' : 'wide #FF00FF magenta separation';
    const gapDesc = transparentPrompt ? 'wide transparent gaps' : 'wide solid magenta gaps';
    prompt = [
      `Redraw the isolated greyscale ${part} sticker shape in Image 2 as an exact pixel-art ${part} for the character in Image 1 (${partId}).`,
      `The 4 slots in Image 2 are 4 isolated views of the same ${part} with ${sepDesc} — keep every view strictly inside its own slot with ZERO occlusion and ZERO overlap.`,
      `STRICT GRID & STYLE LOCK:`,
      `- Output a 16:9 horizontal 4-frame sticker strip (1 row x 4 columns) on a ${bgShort}.`,
      `- Match Image 2's EXACT coarse virtual pixel grid (${face.grid1x4[0]}x${face.grid1x4[1]} blocks: ${face.proportions}).`,
      `  Each virtual pixel must be a crisp solid square block — ZERO sub-pixel fine lines, ZERO blur, ZERO anti-aliasing, ${haloRule}.`,
      `- Limb/shape color guide in Image 2: Bright Silver (#e8e8ec) = highlight, Mid Grey (#96969c) = body, Deep Slate (#464e5c) = shadow, 1px PURE BLACK outer outline. Follow Image 2's exact silhouettes pixel-for-pixel.`,
      `- Use ONLY the exact palette, material colors, metal/wood/cloth shading style and outline color of the character in Image 1; preserve identity of the character so the part attaches cleanly without recoloring.`,
      `- RECOLOR EVERY GREY GUIDE PIXEL into the character's actual materials (e.g. steel-blue armor + gold trim for helm, bright silver blade + gold crossguard + brown leather grip for weapon). ZERO neutral grey guide color may remain in the final part.`,
      `- Keep ${gapDesc} (zero-occlusion sticker sheet), ZERO drop shadow, ZERO text, ZERO labels.`,
    ].join('\n');
  } else {
    if (req.archetype === 'quad_pet_64' && layout !== '2x4') throw new Error(`layout ${layout} is unsupported for action prompt archetype quad_pet_64 (use 2x4)`);
    const actionId = req.actionId ?? 'attack_sword_1';
    const is2x4 = layout === '2x4';
    const is1x2 = layout === '1x2';
    const isQuad = req.archetype === 'quad_pet_64';
    const actionLabel = req.actionLabel ?? actionId;
    title = `ref2 action — ${actionLabel} (${req.archetype}, ${layout})`;
    const isHeroic4K = (req.archetype === 'heroic_128' && is2x4) || (req.archetype === 'heroic_256' && layout === '1x4');
    baseSettings = {
      aspectRatio: is2x4 || is1x2 ? '4:3' : '16:9', resolution: isHeroic4K ? '4K' : '2K', references: ['ref1.png', `ref2_${actionId}_${req.archetype}_${layout}.png`],
      output: `gen_ref2_${actionId}_${req.archetype}_${layout}.png`,
    };
    const back = req.backView
      ? 'BACK VIEW ONLY: show back of hair, neck, and back of clothing. ZERO eyes, ZERO face visible!'
      : face.faceRule;
    const direction = req.direction ?? (req.archetype === 'side_chibi_64' ? '2D side-scroller view facing RIGHT' : '2:1 isometric / 3/4 view facing Southeast (front-right)');
    const prop = req.propScope === 'handheld'
      ? 'PROP SCOPE: handheld only — draw ONLY the tiny handheld prop in the hand; ZERO furniture, tables, chairs or room props.'
      : 'PROP SCOPE: body and clothing only — ZERO furniture, props, ground lines or environment.';
    if (is2x4 && isQuad) {
      prompt = [
        `Dress ALL 8 greyscale pixel-art quadruped poses in Image 2 (2 rows x 4 columns: Top row = Frames 1-4, Bottom row = Frames 5-8 opposite gait) as the exact companion animal from Image 1 performing "${actionLabel}", preserving EVERY pixel block position, paw placement, tail position, and body silhouette from Image 2.`,
        `STRICT 2x4 GRID & STYLE LOCK:`,
        `- Output a 4:3 image (2 rows x 4 columns = 8 frames) on a ${bgShort}.`,
        `- Match Image 2's EXACT coarse virtual pixel grid (${face.grid2x4?.[0] ?? face.grid1x4[0]}x${face.grid2x4?.[1] ?? face.grid1x4[1]} blocks: ${face.proportions}).`,
        `  Each virtual pixel must be a crisp solid square block — ZERO sub-pixel fine lines, ZERO blur, ZERO anti-aliasing, ${haloRule}, ZERO ground shadow, ZERO text, ZERO grid lines.`,
        `- Keep all 8 frames strictly inside their slots with clean ${gapWord} separation between rows and columns (no ears, tail, or paws touching an adjacent frame).`,
        `- Color guide in Image 2: Bright Silver (#e8e8ec) = quadruped body & head highlight; Deep Slate (#464e5c) = far-side legs and shadow; Mid Grey (#96969c) = torso midtone; 1px PURE BLACK outline. Follow the exact far/near leg swap across Top Row (F1-F4) and Bottom Row (F5-F8 opposite gait) pixel-for-pixel.`,
        `- Camera & Facing: ${direction}.`,
        `- NATURAL QUADRUPED MOTION: Keep identity, fur pattern, ears, snout, tail and body proportions 100% consistent across all 8 frames while letting ears, tail and body move naturally following Image 2's gait.`,
        `- ${prop}`,
        `- Face rule: ${back}`,
      ].join('\n');
    } else if (is1x2) {
      prompt = [
        `Dress ALL 2 greyscale fine-pixel mannequin poses in Image 2 (1 row x 2 columns) as the exact character from Image 1 performing "${actionLabel}", preserving EVERY pixel block position, limb angle, foot placement, and body silhouette from Image 2.`,
        `STRICT 1x2 GRID & FINE-PIXEL STYLE LOCK:`,
        `- Output a 4:3 horizontal 2-frame sprite strip (1 row x 2 columns) on a ${bgShort}.`,
        `- Match Image 2's EXACT fine virtual pixel grid (${face.grid1x2?.[0] ?? face.grid1x4[0]}x${face.grid1x2?.[1] ?? face.grid1x4[1]} blocks: ${face.proportions}).`,
        `  Each virtual pixel must be a crisp solid square block with a uniform 1px closed dark outline — ZERO sub-pixel blur, ZERO anti-aliasing, ${haloRule}, ZERO ground shadow, ZERO text, ZERO grid lines.`,
        `- Keep both frames strictly inside their left/right horizontal slots with clean ${gapWord} gap between the two frames (no hair, cape, or limb touching the adjacent frame).`,
        `- Limb color guide in Image 2: Bright Silver (#e8e8ec) = character's RIGHT arm/leg & torso (near); Deep Slate (#464e5c) = character's LEFT arm/leg (far); Mid Grey (#96969c) = head & waist; 1px dark outline. Follow the exact pose, limb angle, and stride of each frame pixel-for-pixel.`,
        `- Camera & Facing: ${direction}.`,
        `- NATURAL LIVING MOTION: Keep identity, hair volume, fine anime portrait details, palette and outfit 100% consistent across both frames while head, neck, shoulders and cloth hem move naturally following Image 2's posture.`,
        `- ${prop}`,
        `- Face rule: ${back}`,
      ].join('\n');
    } else if (is2x4) {
      prompt = [
        `Dress ALL 8 greyscale pixel-art mannequin poses in Image 2 (2 rows x 4 columns: Top row = Frames 1-4, Bottom row = Frames 5-8 opposite stride) as the exact character from Image 1 performing "${actionLabel}", preserving EVERY pixel block position, limb angle, foot placement, and body silhouette from Image 2.`,
        `STRICT 2x4 GRID & STYLE LOCK:`,
        `- Output a 4:3 image (2 rows x 4 columns = 8 frames) on a ${bgShort}.`,
        `- Match Image 2's EXACT coarse virtual pixel grid (${face.grid2x4?.[0] ?? face.grid1x4[0]}x${face.grid2x4?.[1] ?? face.grid1x4[1]} blocks: ${face.proportions}).`,
        `  Each virtual pixel must be a crisp solid square block — ZERO sub-pixel fine lines, ZERO blur, ZERO anti-aliasing, ${haloRule}, ZERO ground shadow, ZERO text, ZERO grid lines.`,
        `- Keep all 8 frames strictly inside their slots with clean ${gapWord} separation between rows and columns (no hair, cape, or bag touching an adjacent frame).`,
        `- Limb color guide in Image 2: Bright Silver (#e8e8ec) = character's RIGHT arm/leg & torso (near); Deep Slate (#464e5c) = character's LEFT arm/leg (far); Mid Grey (#96969c) = head & waist; 1px PURE BLACK outline. Follow the exact left/right limb swap across Top Row (F1-F4) and Bottom Row (F5-F8 opposite stride) pixel-for-pixel.`,
        `- Camera & Facing: ${direction}.`,
        `- NATURAL LIVING MOTION (NO ROBOTIC FROZEN HEAD): Keep identity, hair volume, accessories, outfit palette and proportions 100% consistent across all 8 frames while letting head, neck, shoulders, hair tips and coat/robe hem move together naturally following Image 2's gentle weight-transfer bob.`,
        `- ${prop}`,
        `- Face rule: ${back}`,
      ].join('\n');
    } else {
      const sideRules = req.archetype === 'side_chibi_64'
        ? [
          `CRITICAL side_chibi_64 RULES:`,
          `1. SYMMETRIC 1px WALK BOUNCE: match Image 2's exact vertical positions pixel-for-pixel.`,
          `2. ZERO HAIR SHIMMER LOCK: keep head, face, hair outline and hair highlight band 100% PIXEL-IDENTICAL across all 4 frames.`,
          `3. PROTRUDING HANDS: keep both chubby rounded hands clearly visible outside the silhouette with crisp 1px black outlines as drawn in Image 2.`,
          `4. Pure crisp hand-pixeled 2D pixel art matching Image 2's exact ${face.grid1x4[0]}x${face.grid1x4[1]} virtual pixel grid, 1px pure black (#000000) outer outline around all hair/body/shoes, ZERO blur, ZERO anti-aliasing, ZERO ground line, ZERO text.`,
        ].join('\n')
        : '';
      prompt = [
        `Dress the 4-frame greyscale pixel-art mannequin poses in Image 2 as the exact character from Image 1 performing "${actionLabel}", preserving EVERY pixel block position, limb angle, foot placement, and body silhouette from Image 2.`,
        `STRICT 1x4 GRID & STYLE LOCK:`,
        `- Output a 16:9 horizontal 4-frame sprite strip (1 row x 4 columns) on a ${bgShort}.`,
        `- Match Image 2's EXACT coarse virtual pixel grid (${face.grid1x4[0]}x${face.grid1x4[1]} blocks: ${face.proportions}).`,
        `  Each virtual pixel must be a crisp solid square block — ZERO sub-pixel fine lines, ZERO blur, ZERO anti-aliasing, ${haloRule}, ZERO ground shadow, ZERO text or labels.`,
        `- Keep all 4 frames strictly inside their horizontal slots with clean ${gapWord} gap between frames (no hair, cape or sword touching an adjacent frame).`,
        `- Limb color guide in Image 2: Bright Silver (#e8e8ec) = character's RIGHT arm/leg & torso (near); Deep Slate (#464e5c) = character's LEFT arm/leg (far); Mid Grey (#96969c) = head & waist; 1px PURE BLACK outline. Follow the exact pose, limb angle, weapon grip and stride of each frame.`,
        `- Camera & Facing: ${direction}.`,
        `- NATURAL LIVING MOTION: Keep identity, hair volume, palette and outfit 100% consistent across frames while head, neck, shoulders and cloth hem move together naturally with Image 2's posture.`,
        `- ${prop}`,
        `- Face rule: ${back}`,
        ...(sideRules ? [sideRules] : []),
      ].join('\n');
    }
  }

  return { title, prompt, baseSettings };
}

function formatChannelPrompt(
  req: PromptRequest,
  body: string,
  baseSettings: { aspectRatio: string; resolution: string; references: string[]; output: string },
  transparentPrompt: boolean,
): string {
  const channelLabel = req.channel === 'A' ? 'Mode A (API channel)' : 'Mode B (manual drop channel)';
  const refs = baseSettings.references.length > 0
    ? baseSettings.references.map((r, i) => `Image ${i + 1} = ${r}`).join(', ')
    : 'No reference images required (text-to-image).';
  const saveLine = transparentPrompt
    ? `5. Save the returned lossless transparent-background PNG image as ${baseSettings.output}.`
    : `5. Save the returned flat #FF00FF image as ${baseSettings.output}.`;
  if (req.channel === 'B') {
    return [
      body, '',
      `MODE B MANUAL DROP (${channelLabel}):`,
      `1. Open any multimodal image model UI (e.g. Nano Banana 3 / GPT Image / Qwen-Image).`,
      `2. ${refs}`,
      `3. Aspect ratio = ${baseSettings.aspectRatio}, resolution = ${baseSettings.resolution}.`,
      `4. Paste the prompt above verbatim and generate.`,
      saveLine,
    ].join('\n');
  }
  return `[${channelLabel}] Reference images: ${baseSettings.references.length > 0 ? baseSettings.references.map((r, i) => `Image ${i + 1} = ${r}`).join('; ') : 'none'}. Aspect ratio ${baseSettings.aspectRatio}, resolution ${baseSettings.resolution}.\n\n${body}`;
}

/** Dual-Channel Mode A (API multimodal edit) / Mode B (manual web-chat drop) prompt builder. */
export function buildPrompt(req: PromptRequest): BuiltPrompt {
  const transparentPrompt = req.background === 'transparent';
  const { title, prompt: body, baseSettings } = renderPromptBody(req, transparentPrompt);
  const prompt = formatChannelPrompt(req, body, baseSettings, transparentPrompt);
  const nb3Background: 'transparent' | 'opaque' = req.background === 'magenta' ? 'opaque' : 'transparent';
  const cliTransparent = nb3Background === 'transparent';
  const cliPrompt = cliTransparent === transparentPrompt
    ? prompt
    : formatChannelPrompt(req, renderPromptBody(req, cliTransparent).prompt, baseSettings, cliTransparent);
  const settings: BuiltPrompt['settings'] = {
    ...baseSettings,
    nb3: buildNb3Settings(req, baseSettings, nb3Background, cliPrompt),
  };
  return { channel: req.channel, kind: req.kind, title, prompt, settings };
}
