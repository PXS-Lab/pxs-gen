/**
 * NB3-Rig character exporter.
 *
 * Emits Strip PNG, GIF, Indexed PNG + 1D palette LUT PNG, Aseprite JSON,
 * TexturePacker JSON, Godot .tres, manifest and optional ZIP from a
 * `pxs-rig-character/1` bundle JSON.
 */

import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { canonicalStringify } from './canonical-json.ts';

import { encodeGif } from './gif.ts';
import { encodeIndexedPng, encodePaletteLut, type IndexedImage, type PalettePresetName, type SemanticGroup } from './indexed-palette.ts';
import { encodePng } from './png.ts';
import { getRigProfile } from './rig-profile.ts';
import type { ResolvedActionDirection, SerializedActionDirection, SerializedIndexedSprite, RigCharacterBundle } from './rig-pipeline.ts';
import { decodeSpriteIndices, mirrorIndexedCells, resolveActionDirection, renderHairLayer, renderOutfitLayer, renderSerialized, serializedToIndexed } from './rig-pipeline.ts';
import { blitSprite, composeRigFrame, mirrorRgbaX, type RgbaSprite } from './rig-compositor.ts';
import { encodeZip } from './zip.ts';
import { sha256, WorkspaceError } from './errors.ts';
import { applySlotOverrides, validateSlotOverrides, type SlotOverrides } from './rig-slots.ts';
import type { ExportFile, ExportFormat, ExportOptions } from './export-types.ts';

export interface RigExportManifest {
  schema: 'pxs-gen/rig-export-manifest/1';
  rigId: string;
  profile: string;
  contentHash: string;
  viewport: { width: number; height: number; baseOffsetY: number };
  options: {
    facing: 'e' | 'w';
    scale: 1 | 2 | 4;
    padding: number;
    background: string;
    actions: string[];
    palettes: string[];
    outfit: string;
  };
  sheet: { file: string; width: number; height: number } | null;
  actions: Array<{
    id: string;
    direction?: string;
    loop: boolean;
    frameDurationMs: number;
    strip: string | null;
    gif: string | null;
    frames: Array<{ index: number; file: string | null; durationMs: number; rect: { x: number; y: number; w: number; h: number } }>;
  }>;
  palettes: Record<string, { lut: string | null; indexed: Record<string, string | null> }>;
  hairLayers: Record<string, { hair_bangs: string | null; hair_back: string | null; hair_top: string | null }>;
  hairLuts: Record<string, Record<string, string | null>>;
  gear: string[];
  files: ExportFile[];
  slotOverrides?: SlotOverrides;
}

export interface RigExportResult {
  directory: string;
  manifest: RigExportManifest;
  files: readonly ExportFile[];
}

interface PendingFile {
  path: string;
  data: Uint8Array;
}

const UTF8 = new TextEncoder();
const PRESETS: readonly PalettePresetName[] = ['original', 'ember', 'frost', 'forest'];

function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function parseBackground(background: ExportOptions['background']): readonly [number, number, number, number] {
  if (background === 'transparent') return [0, 0, 0, 0];
  if (!/^#[0-9a-fA-F]{6}$/.test(background)) {
    throw new WorkspaceError('WORKSPACE_INVALID', 'background must be "transparent" or "#rrggbb"', { background });
  }
  return [
    Number.parseInt(background.slice(1, 3), 16),
    Number.parseInt(background.slice(3, 5), 16),
    Number.parseInt(background.slice(5, 7), 16),
    255,
  ];
}

async function assertEmptyDirectory(out: string): Promise<void> {
  try {
    const entries = await readdir(out);
    if (entries.length > 0) {
      throw new WorkspaceError('EXPORT_OUT_NOT_EMPTY', `output directory "${out}" is not empty`, { out, entries: entries.sort(compareStrings) });
    }
  } catch (error) {
    if (error instanceof WorkspaceError) throw error;
    if (typeof error === 'object' && error !== null && 'code' in error) {
      if (error.code === 'ENOENT') return;
      if (error.code === 'ENOTDIR') throw new WorkspaceError('EXPORT_OUT_NOT_EMPTY', `output path "${out}" is not a directory`, { out });
    }
    throw error;
  }
}

async function loadRigBundle(sourcePath: string): Promise<RigCharacterBundle> {
  let text: string;
  try {
    text = await readFile(sourcePath, 'utf8');
  } catch (error) {
    throw new WorkspaceError('WORKSPACE_INVALID', `cannot read rig bundle "${sourcePath}"`, error);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch (error) {
    throw new WorkspaceError('WORKSPACE_INVALID', `rig bundle "${sourcePath}" is not valid JSON`, error);
  }
  if (typeof parsed !== 'object' || parsed === null || !('schemaVersion' in parsed) || parsed.schemaVersion !== 'pxs-rig-character/1') {
    throw new WorkspaceError('WORKSPACE_INVALID', `"${sourcePath}" is not a pxs-rig-character/1 bundle`);
  }
  return parsed as RigCharacterBundle;
}

/** Composes one viewport cell (base sprite offset by baseOffsetY). */
function composeViewportBase(frame: RgbaSprite, viewport: RigCharacterBundle['viewport']): RgbaSprite {
  const base = { width: viewport.width, height: viewport.height, rgba: new Uint8Array(viewport.width * viewport.height * 4) };
  blitSprite(base, frame, 0, viewport.baseOffsetY);
  return base;
}

function sliceCellFrame(strip: RgbaSprite, cell: number, index: number): RgbaSprite {
  const rgba = new Uint8Array(cell * cell * 4);
  for (let y = 0; y < cell; y += 1) {
    const start = (y * strip.width + index * cell) * 4;
    rgba.set(strip.rgba.subarray(start, start + cell * 4), y * cell * 4);
  }
  return { width: cell, height: cell, rgba };
}

function fillBackground(width: number, height: number, background: readonly [number, number, number, number]): Uint8Array {
  const rgba = new Uint8Array(width * height * 4);
  if (background[3] !== 0) {
    for (let i = 0; i < width * height; i += 1) rgba.set(background, i * 4);
  }
  return rgba;
}

function paintScaled(target: Uint8Array, targetWidth: number, src: RgbaSprite, scale: number, originX: number, originY: number): void {
  for (let y = 0; y < src.height; y += 1) {
    for (let x = 0; x < src.width; x += 1) {
      const s = (y * src.width + x) * 4;
      if (src.rgba[s + 3] < 128) continue;
      for (let sy = 0; sy < scale; sy += 1) for (let sx = 0; sx < scale; sx += 1) {
        target.set(src.rgba.subarray(s, s + 4), ((originY + y * scale + sy) * targetWidth + originX + x * scale + sx) * 4);
      }
    }
  }
}

/** Builds a viewport-sized true indexed strip (top padding filled with transparentIndex). */
function viewportIndexedStrip(
  actionStrip: SerializedIndexedSprite,
  viewport: RigCharacterBundle['viewport'],
  preset: PalettePresetName,
): IndexedImage {
  const source = serializedToIndexed(actionStrip, preset);
  const width = actionStrip.width;
  const height = viewport.height;
  const transparentIndex = source.transparentIndex;
  const indices = new Uint8Array(width * height).fill(transparentIndex);
  for (let y = 0; y < actionStrip.height; y += 1) {
    const ty = viewport.baseOffsetY + y;
    if (ty < 0 || ty >= height) continue;
    indices.set(source.indices.subarray(y * width, (y + 1) * width), ty * width);
  }
  return { ...source, height, indices };
}

function buildAseprite(actions: RigExportManifest['actions'], sheetFile: string, sheetWidth: number, sheetHeight: number, scale: number): string {
  const frames: Record<string, unknown> = {};
  for (const action of actions) {
    for (const frame of action.frames) {
      const key = frame.file ?? `${action.id}/${String(frame.index).padStart(3, '0')}.png`;
      frames[key] = {
        frame: { ...frame.rect },
        rotated: false,
        trimmed: false,
        spriteSourceSize: { x: 0, y: 0, w: frame.rect.w, h: frame.rect.h },
        sourceSize: { w: frame.rect.w, h: frame.rect.h },
        duration: frame.durationMs,
      };
    }
  }
  let cursor = 0;
  const tags = actions.map((action) => {
    const from = cursor;
    cursor += action.frames.length;
    return {
      name: action.id,
      from,
      to: cursor - 1,
      direction: 'forward',
      repeat: action.loop ? 'infinite' : '1',
    };
  });
  return JSON.stringify({
    frames,
    meta: { image: sheetFile, format: 'RGBA8888', size: { w: sheetWidth, h: sheetHeight }, scale: String(scale), frameTags: tags },
  });
}

function buildTexturePacker(actions: RigExportManifest['actions'], sheetFile: string, sheetWidth: number, sheetHeight: number, scale: number): string {
  const frames: Record<string, unknown> = {};
  const animations: Record<string, string[]> = {};
  for (const action of actions) {
    animations[action.id] = [];
    for (const frame of action.frames) {
      const key = frame.file ?? `${action.id}/${String(frame.index).padStart(3, '0')}.png`;
      frames[key] = {
        frame: { ...frame.rect },
        rotated: false,
        trimmed: false,
        spriteSourceSize: { x: 0, y: 0, w: frame.rect.w, h: frame.rect.h },
        sourceSize: { w: frame.rect.w, h: frame.rect.h },
      };
      animations[action.id]!.push(key);
    }
  }
  return JSON.stringify({
    frames,
    animations,
    meta: { image: sheetFile, format: 'RGBA8888', size: { w: sheetWidth, h: sheetHeight }, scale: String(scale) },
  });
}

function buildGodot(actions: RigExportManifest['actions'], sheetFile: string): string {
  const total = actions.reduce((n, a) => n + a.frames.length, 0);
  const lines = [
    `[gd_resource type="SpriteFrames" load_steps=${String(total + 2)} format=3]`,
    '',
    `[ext_resource type="Texture2D" path="res://${sheetFile}" id="1_sheet"]`,
    '',
  ];
  for (const action of actions) {
    for (const frame of action.frames) {
      lines.push(
        `[sub_resource type="AtlasTexture" id="AtlasTexture_${action.id}_${String(frame.index)}"]`,
        'atlas = ExtResource("1_sheet")',
        `region = Rect2(${String(frame.rect.x)}, ${String(frame.rect.y)}, ${String(frame.rect.w)}, ${String(frame.rect.h)})`,
        '',
      );
    }
  }
  const blocks = actions.map((action) => {
    const frames = action.frames.map((frame) => `{\n"duration": ${frame.durationMs.toFixed(1)},\n"texture": SubResource("AtlasTexture_${action.id}_${String(frame.index)}")\n}`).join(', ');
    return `{\n"frames": [${frames}],\n"loop": ${action.loop ? 'true' : 'false'},\n"name": &"${action.id}",\n"speed": 1000.0\n}`;
  });
  lines.push('[resource]', `animations = [${blocks.join(', ')}]`);
  return `${lines.join('\n')}\n`;
}

function hairLayerStripIndexed(actionId: string, view: SerializedActionDirection, layerKey: 'hair_bangs' | 'hair_back' | 'hair_top'): IndexedImage {
  if (!view.hairLayers) throw new Error(`action "${actionId}" has no hair layers`);
  const hair = view.hairLayers;
  const width = view.strip.width;
  const height = view.strip.height;
  const cell = height;
  const transparentIndex = hair.transparentIndex;
  const indices = new Uint8Array(width * height).fill(transparentIndex);
  for (const [frameIndex, frame] of hair.frames.entries()) {
    if (frameIndex * cell >= width) break;
    const layerIndices = decodeSpriteIndices(frame[layerKey]);
    for (let y = 0; y < cell; y += 1) {
      indices.set(layerIndices.subarray(y * cell, (y + 1) * cell), y * width + frameIndex * cell);
    }
  }
  const palette = hair.palette.map((rgb, index) => ({
    index,
    rgb,
    hex: `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`,
    group: (hair.groups[index] ?? 'hair') as SemanticGroup,
    count: 0,
  }));
  const groups: Record<SemanticGroup, number[]> = { hair: [], skin: [], outfit: [], accent: [], outline: [] };
  for (const entry of palette) groups[entry.group].push(entry.index);
  return {
    width, height, indices, transparentIndex, palette, groups,
    telemetry: { colors: palette.length, mse: 0, maxError: 0, opaquePixels: 0 },
  };
}

export async function exportRigCharacter(sourcePath: string, options: ExportOptions): Promise<RigExportResult> {
  if ((options.scale !== 1 && options.scale !== 2 && options.scale !== 4) || !Number.isInteger(options.padding) || options.padding < 0 || options.padding > 16) {
    throw new WorkspaceError('WORKSPACE_INVALID', 'export scale or padding is invalid', { scale: options.scale, padding: options.padding });
  }
  const background = parseBackground(options.background);
  await assertEmptyDirectory(options.out);
  const loadedBundle = await loadRigBundle(sourcePath);
  const allActionIds = Object.keys(loadedBundle.actions);
  const allItemIds = [...Object.keys(loadedBundle.weapons), ...Object.keys(loadedBundle.hats)];
  let activeOverrides: SlotOverrides | null = null;
  if (options.slotsFile !== undefined) {
    let rawText: string;
    try {
      rawText = await readFile(options.slotsFile, 'utf8');
    } catch (error) {
      throw new WorkspaceError('WORKSPACE_INVALID', `cannot read slots file "${options.slotsFile}"`, error);
    }
    let parsedOverrides: unknown;
    try {
      parsedOverrides = JSON.parse(rawText);
    } catch (error) {
      throw new WorkspaceError('WORKSPACE_INVALID', `slots file "${options.slotsFile}" is not valid JSON`, error);
    }
    activeOverrides = validateSlotOverrides(parsedOverrides, { actionIds: allActionIds, itemIds: allItemIds });
  } else if (loadedBundle.slotOverrides !== undefined) {
    activeOverrides = validateSlotOverrides(loadedBundle.slotOverrides, { actionIds: allActionIds, itemIds: allItemIds });
  }
  const bundle = activeOverrides === null
    ? loadedBundle
    : applySlotOverrides(loadedBundle, activeOverrides, { actionIds: allActionIds, itemIds: allItemIds });
  let actionIds = allActionIds;
  if (options.actions !== undefined) {
    for (const id of options.actions) {
      if (!Object.hasOwn(bundle.actions, id)) {
        throw new WorkspaceError('ACTION_UNKNOWN', `unknown rig action id "${id}"`, { action: id, available: allActionIds });
      }
    }
    const selected = new Set(options.actions);
    actionIds = allActionIds.filter((id) => selected.has(id));
  }
  if (actionIds.length === 0) throw new WorkspaceError('ACTION_UNKNOWN', 'no rig actions selected', { actions: options.actions ?? [] });

  const formats = new Set<ExportFormat>(options.formats);
  if (formats.has('aseprite') || formats.has('texturepacker') || formats.has('godot')) formats.add('png');
  const cell = bundle.cell;
  const vp = bundle.viewport;
  const scale = options.scale;
  const padding = options.padding;
  const flipX = options.facing === 'w';
  const outfitIds = Object.keys(bundle.outfits ?? {});
  const selectedOutfit = options.outfit ?? bundle.defaultOutfit ?? outfitIds[0] ?? 'none';
  if (selectedOutfit !== 'none' && !outfitIds.includes(selectedOutfit)) {
    throw new WorkspaceError('WORKSPACE_INVALID', `unknown outfit "${selectedOutfit}"`, { outfit: selectedOutfit, available: ['none', ...outfitIds] });
  }
  const outfitInfo = selectedOutfit !== 'none' ? bundle.outfits?.[selectedOutfit] : undefined;
  const outfitCoverage = outfitInfo?.coverage ?? 'body';
  const headOcclude = outfitInfo?.headOcclude ?? (outfitCoverage === 'full_head' ? 'full' : 'none');
  const suppressHeadgear = outfitInfo?.suppressesHeadgear ?? (outfitCoverage === 'full_head');
  const profile = getRigProfile(bundle.profile);
  const selectedDirection = options.direction ?? profile.directions.canonical[0];
  if (selectedDirection === undefined) {
    throw new WorkspaceError('WORKSPACE_INVALID', `profile "${profile.id}" has no canonical direction`, { profile: bundle.profile });
  }
  if (!profile.directions.codes.includes(selectedDirection)) {
    throw new WorkspaceError('WORKSPACE_INVALID', `unknown direction "${selectedDirection}" for profile "${profile.id}"`, { direction: selectedDirection, available: profile.directions.codes });
  }
  const isMultiBundle = Object.values(bundle.actions).some((action) => action.directions !== undefined);
  const useDirectionPaths = isMultiBundle || options.direction !== undefined;
  const dirTag = useDirectionPaths ? `-${selectedDirection}` : '';
  const resolvedByAction: Record<string, ResolvedActionDirection> = {};
  for (const actionId of actionIds) resolvedByAction[actionId] = resolveActionDirection(bundle.actions[actionId]!, profile, selectedDirection);
  const outputs: PendingFile[] = [];
  const contentHash = sha256(UTF8.encode(JSON.stringify(bundle)));

  const actionFrames: Record<string, RgbaSprite[]> = {};
  interface InternalAction {
    id: string; direction?: string; loop: boolean; frameDurationMs: number; strip: string; gif: string | null;
    frames: Array<{ index: number; file: string; durationMs: number; rect: { x: number; y: number; w: number; h: number } }>;
  }
  const manifestActions: InternalAction[] = [];
  const sheetFile = `${bundle.id}${dirTag}-sheet.png`;
  const cellW = vp.width * scale;
  const cellH = vp.height * scale;
  const maxFrames = Math.max(1, ...actionIds.map((actionId) => resolvedByAction[actionId]!.view.sockets.length));
  const stripWidth = maxFrames * cellW + Math.max(0, maxFrames - 1) * padding;
  const sheetWidth = stripWidth;
  const sheetHeight = actionIds.length * cellH + (actionIds.length - 1) * padding;

  actionIds.forEach((actionId, row) => {
    const action = bundle.actions[actionId]!;
    const resolved = resolvedByAction[actionId]!;
    const view = resolved.view;
    const mirrorOutput = flipX || resolved.mirrored;
    const strip = renderSerialized(view.strip, 'original');
    const composedFrames: RgbaSprite[] = [];
    for (let f = 0; f < view.sockets.length; f += 1) {
      const baseCell = sliceCellFrame(strip, cell, f);
      const outfitSet = selectedOutfit !== 'none' ? view.outfits?.[selectedOutfit] : undefined;
      const outfit = outfitSet?.frames[f] ? renderOutfitLayer(outfitSet.frames[f]!, outfitSet, 'original') : undefined;
      const isCompleteSkin = outfit !== undefined && outfitInfo?.composition === 'complete';
      const hairFrame = isCompleteSkin ? undefined : view.hairLayers?.frames?.[f];
      const hair = hairFrame && view.hairLayers ? {
        bangs: renderHairLayer(hairFrame.hair_bangs, view.hairLayers, 'original'),
        back: renderHairLayer(hairFrame.hair_back, view.hairLayers, 'original'),
        top: renderHairLayer(hairFrame.hair_top, view.hairLayers, 'original'),
      } : undefined;
      const composedCell = composeRigFrame({
        base: baseCell,
        ...(outfit === undefined ? {} : { outfit }),
        ...(isCompleteSkin ? { completeSkin: true } : {}),
        ...(hair === undefined ? {} : { hair }),
        headOcclude,
        suppressHeadgear,
        ...(view.zOrder === undefined ? {} : { zOrder: view.zOrder }),
      });
      let viewportFrame = composeViewportBase(composedCell, vp);
      if (mirrorOutput) viewportFrame = mirrorRgbaX(viewportFrame);
      composedFrames.push(viewportFrame);
    }
    actionFrames[actionId] = composedFrames;
    const stripFile = `${bundle.id}-${actionId}${dirTag}.png`;
    const gifFile = `${bundle.id}-${actionId}${dirTag}.gif`;
    const frameEntries: InternalAction['frames'] = view.sockets.map((_, index) => ({
      index,
      file: `${actionId}${dirTag}/${String(index).padStart(3, '0')}.png`,
      durationMs: action.frameDurationMs,
      rect: { x: index * (cellW + padding), y: row * (cellH + padding), w: cellW, h: cellH },
    }));
    manifestActions.push({
      id: actionId,
      ...(useDirectionPaths ? { direction: selectedDirection } : {}),
      loop: action.loop,
      frameDurationMs: action.frameDurationMs,
      strip: stripFile,
      gif: formats.has('gif') ? gifFile : null,
      frames: frameEntries,
    });
    if (formats.has('png')) {
      const sheet = fillBackground(stripWidth, cellH, background);
      composedFrames.forEach((frame, index) => paintScaled(sheet, stripWidth, frame, scale, index * (cellW + padding), 0));
      outputs.push({ path: stripFile, data: encodePng(stripWidth, cellH, sheet) });
    }
  });

  if (formats.has('png')) {
    const sheet = fillBackground(sheetWidth, sheetHeight, background);
    for (const action of manifestActions) {
      const frames = actionFrames[action.id]!;
      frames.forEach((frame, index) => paintScaled(sheet, sheetWidth, frame, scale, action.frames[index]!.rect.x, action.frames[index]!.rect.y));
    }
    outputs.push({ path: sheetFile, data: encodePng(sheetWidth, sheetHeight, sheet) });
  }

  if (formats.has('gif')) {
    for (const action of manifestActions) {
      const actionData = bundle.actions[action.id]!;
      const frames = actionFrames[action.id]!.map((frame) => {
        const rgba = fillBackground(cellW, cellH, background);
        paintScaled(rgba, cellW, frame, scale, 0, 0);
        return { rgba, delayMs: actionData.frameDurationMs };
      });
      outputs.push({
        path: action.gif!,
        data: encodeGif(frames, cellW, cellH, { loop: actionData.loop ? 'infinite' : 'once', transparent: background[3] === 0 }),
      });
    }
  }

  if (formats.has('frames')) {
    for (const action of manifestActions) {
      actionFrames[action.id]!.forEach((frame, index) => {
        const rgba = fillBackground(cellW, cellH, background);
        paintScaled(rgba, cellW, frame, scale, 0, 0);
        outputs.push({ path: action.frames[index]!.file, data: encodePng(cellW, cellH, rgba) });
      });
    }
  }

  if (formats.has('indexed')) {
    for (const actionId of actionIds) {
      const resolved = resolvedByAction[actionId]!;
      const view = resolved.view;
      const mirrorOutput = flipX || resolved.mirrored;
      for (const preset of PRESETS) {
        const indexed = viewportIndexedStrip(view.strip, vp, preset);
        if (mirrorOutput) mirrorIndexedCells(indexed.indices, indexed.width, cell);
        outputs.push({ path: `${bundle.id}-${actionId}${dirTag}-${preset}-indexed.png`, data: encodeIndexedPng(indexed) });
      }
      if (view.hairLayers) {
        for (const layerKey of ['hair_bangs', 'hair_back', 'hair_top'] as const) {
          const layer = hairLayerStripIndexed(actionId, view, layerKey);
          if (mirrorOutput) mirrorIndexedCells(layer.indices, layer.width, cell);
          outputs.push({
            path: `${bundle.id}-${actionId}${dirTag}-${layerKey}-indexed.png`,
            data: encodeIndexedPng(layer),
          });
        }
      }
    }
    for (const gear of [...Object.values(bundle.weapons), ...Object.values(bundle.hats)]) {
      for (const preset of PRESETS) {
        const indexed = serializedToIndexed(gear.sprite, preset);
        outputs.push({ path: `gear/${gear.id}-${preset}-indexed.png`, data: encodeIndexedPng(indexed) });
      }
    }
  }

  if (formats.has('lut')) {
    const baseView = resolvedByAction[actionIds[0]!]!.view;
    for (const preset of PRESETS) {
      outputs.push({ path: `${bundle.id}-palette${dirTag}-${preset}.png`, data: encodePaletteLut(baseView.strip.luts[preset]) });
    }
    for (const actionId of actionIds) {
      const view = resolvedByAction[actionId]!.view;
      if (!view.hairLayers) continue;
      for (const preset of PRESETS) {
        outputs.push({
          path: `${bundle.id}-${actionId}${dirTag}-hair-palette-${preset}.png`,
          data: encodePaletteLut(view.hairLayers.luts[preset] ?? view.hairLayers.palette),
        });
      }
    }
    for (const gear of [...Object.values(bundle.weapons), ...Object.values(bundle.hats)]) {
      for (const preset of PRESETS) {
        outputs.push({ path: `gear/${gear.id}-palette-${preset}.png`, data: encodePaletteLut(gear.sprite.luts[preset]) });
      }
    }
  }

  if (formats.has('png')) {
    for (const gear of [...Object.values(bundle.weapons), ...Object.values(bundle.hats)]) {
      const rendered = renderSerialized(gear.sprite, 'original');
      outputs.push({ path: `gear/${gear.id}.png`, data: encodePng(rendered.width, rendered.height, rendered.rgba) });
    }
  }

  if (activeOverrides !== null) {
    outputs.push({ path: 'slot-overrides.json', data: UTF8.encode(`${canonicalStringify(activeOverrides)}\n`) });
  }

  if (formats.has('aseprite')) {
    outputs.push({ path: `${bundle.id}${dirTag}.aseprite.json`, data: UTF8.encode(buildAseprite(manifestActions, sheetFile, sheetWidth, sheetHeight, scale)) });
  }
  if (formats.has('texturepacker')) {
    outputs.push({ path: `${bundle.id}${dirTag}.texturepacker.json`, data: UTF8.encode(buildTexturePacker(manifestActions, sheetFile, sheetWidth, sheetHeight, scale)) });
  }
  if (formats.has('godot')) {
    outputs.push({ path: `${bundle.id}${dirTag}.godot.tres`, data: UTF8.encode(buildGodot(manifestActions, sheetFile)) });
  }

  const hairLayerMap: RigExportManifest['hairLayers'] = {};
  for (const actionId of actionIds) {
    const view = resolvedByAction[actionId]!.view;
    hairLayerMap[actionId] = {
      hair_bangs: formats.has('indexed') && view.hairLayers ? `${bundle.id}-${actionId}${dirTag}-hair_bangs-indexed.png` : null,
      hair_back: formats.has('indexed') && view.hairLayers ? `${bundle.id}-${actionId}${dirTag}-hair_back-indexed.png` : null,
      hair_top: formats.has('indexed') && view.hairLayers ? `${bundle.id}-${actionId}${dirTag}-hair_top-indexed.png` : null,
    };
  }
  const paletteMap: RigExportManifest['palettes'] = {};
  for (const preset of PRESETS) {
    paletteMap[preset] = {
      lut: formats.has('lut') ? `${bundle.id}-palette${dirTag}-${preset}.png` : null,
      indexed: Object.fromEntries(actionIds.map((actionId) => [actionId, formats.has('indexed') ? `${bundle.id}-${actionId}${dirTag}-${preset}-indexed.png` : null])),
    };
  }
  const hairLutMap: RigExportManifest['hairLuts'] = {};
  for (const actionId of actionIds) {
    const view = resolvedByAction[actionId]!.view;
    hairLutMap[actionId] = Object.fromEntries(PRESETS.map((preset) => [
      preset,
      formats.has('lut') && view.hairLayers ? `${bundle.id}-${actionId}${dirTag}-hair-palette-${preset}.png` : null,
    ]));
  }
  const gearIds = [...Object.values(bundle.weapons), ...Object.values(bundle.hats)].map((gear) => gear.id);
  const fileRecords: ExportFile[] = outputs
    .map((file) => ({ path: file.path, bytes: file.data.byteLength, sha256: sha256(file.data) }))
    .sort((a, b) => compareStrings(a.path, b.path));
  const manifest: RigExportManifest = {
    schema: 'pxs-gen/rig-export-manifest/1',
    rigId: bundle.id,
    profile: bundle.profile,
    contentHash,
    viewport: { ...vp },
    options: {
      facing: options.facing,
      scale,
      padding,
      background: options.background,
      actions: actionIds,
      palettes: [...PRESETS],
      outfit: selectedOutfit,
    },
    sheet: formats.has('png') ? { file: sheetFile, width: sheetWidth, height: sheetHeight } : null,
    actions: manifestActions.map((action) => ({
      ...action,
      strip: formats.has('png') ? action.strip : null,
      frames: action.frames.map((frame) => ({ ...frame, file: formats.has('frames') ? frame.file : null })),
    })),
    palettes: paletteMap,
    hairLayers: hairLayerMap,
    hairLuts: hairLutMap,
    gear: gearIds,
    files: fileRecords,
    ...(activeOverrides === null ? {} : { slotOverrides: activeOverrides }),
  };

  let manifestBytes: Uint8Array | null = null;
  if (formats.has('manifest')) {
    manifestBytes = UTF8.encode(canonicalStringify(manifest));
    outputs.push({ path: `${bundle.id}${dirTag}.export.json`, data: manifestBytes });
  }

  if (formats.has('zip')) {
    const entries = [{ name: 'rig.json', data: UTF8.encode(canonicalStringify(bundle)) }, ...outputs.map((file) => ({ name: file.path, data: file.data }))];
    outputs.push({ path: `${bundle.id}${dirTag}.zip`, data: encodeZip(entries) });
  }

  for (const output of outputs) {
    const target = join(options.out, ...output.path.split('/'));
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, output.data);
  }
  return { directory: options.out, manifest, files: fileRecords };
}
