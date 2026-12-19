import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { compileV2Character, type V2Character, type V2Frame } from '@pxs-gen/pixel';
import {
  PRESET_ACTION_IDS,
  V2ValidationError,
  canonicalStringify,
  validateActionExtension,
  validateV2Bundle,
  type ActionExtension,
  type V2Bundle,
} from '@pxs-gen/protocol';

import { encodeGif } from './gif.ts';
import { encodePng } from './png.ts';
import { sha256, WorkspaceError } from './errors.ts';
import { CharacterWorkspace } from './workspace.ts';
import { encodeZip } from './zip.ts';

export type ExportFormat =
  | 'png'
  | 'gif'
  | 'frames'
  | 'aseprite'
  | 'texturepacker'
  | 'godot'
  | 'indexed'
  | 'lut'
  | 'manifest'
  | 'zip';

export type ExportSource = { kind: 'bundle'; path: string } | { kind: 'workspace'; path: string };

export interface ExportOptions {
  out: string;
  formats: readonly ExportFormat[];
  actions?: readonly string[];
  scale: 1 | 2 | 4;
  padding: number;
  facing: 'e' | 'w';
  hideEquipment: boolean;
  background: 'transparent' | `#${string}`;
  extensions: readonly string[];
  /** Optional NB3-Rig slot-overrides.json applied during rig export. */
  slotsFile?: string;
  /** Optional NB3-Rig outfit id to compose into exported frames ('none' = base only). */
  outfit?: string;
  /** Optional NB3-Rig direction code for multi-direction bundles (S/E/N/W; W mirrors E). */
  direction?: string;
}

export interface ExportFile {
  path: string;
  bytes: number;
  sha256: string;
}

export interface ExportManifest {
  schema: 'pxs-gen/export-manifest/1';
  bundleId: string;
  contentHash: string;
  base: string;
  actionLib: string;
  canvas: 64;
  groundY: 50;
  options: {
    facing: 'e' | 'w';
    hideEquipment: boolean;
    scale: 1 | 2 | 4;
    padding: number;
    background: ExportOptions['background'];
    actions: string[];
    extensions: string[];
  };
  sheet: { file: string; layout: 'strip' | 'grid'; width: number; height: number } | null;
  actions: Array<{
    id: string;
    source: 'preset' | 'extension';
    loop: boolean;
    frames: Array<{
      index: number;
      file: string;
      durationMs: number;
      rect: { x: number; y: number; w: number; h: number };
    }>;
  }>;
  files: ExportFile[];
}

export interface ExportResult {
  directory: string;
  manifest: ExportManifest;
  files: readonly ExportFile[];
}

interface ActionFrameInfo {
  index: number;
  frame: V2Frame;
  file: string;
  rect: { x: number; y: number; w: number; h: number };
}

interface ActionInfo {
  id: string;
  source: 'preset' | 'extension';
  loop: boolean;
  row: number;
  frames: ActionFrameInfo[];
}

interface PendingFile {
  path: string;
  data: Uint8Array;
}

const UTF8 = new TextEncoder();

function compareStrings(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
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

function compileCharacter(
  bundle: V2Bundle,
  facing: 'e' | 'w',
  hideEquipment: boolean,
): V2Character {
  try {
    return compileV2Character(bundle, { facing, hideEquipment });
  } catch (error) {
    if (error instanceof V2ValidationError) {
      throw new WorkspaceError('VALIDATION_FAILED', 'character bundle failed validation', { issues: error.issues });
    }
    throw error;
  }
}

async function loadSource(source: ExportSource): Promise<V2Bundle> {
  if (source.kind === 'workspace') {
    return (await CharacterWorkspace.open(source.path)).readBundle();
  }
  let text: string;
  try {
    text = await readFile(source.path, 'utf8');
  } catch (error) {
    throw new WorkspaceError('WORKSPACE_INVALID', `cannot read bundle "${source.path}"`, error);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch (error) {
    throw new WorkspaceError('WORKSPACE_INVALID', `bundle "${source.path}" is malformed`, error);
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new WorkspaceError('WORKSPACE_INVALID', `bundle "${source.path}" must contain an object`);
  }
  return parsed as V2Bundle; // compileCharacter validates the full bundle shape.
}

async function loadFileExtensions(
  paths: readonly string[],
  inline: readonly ActionExtension[],
): Promise<ActionExtension[]> {
  const extensionIds = inline.map((extension) => extension.id);
  const loaded: ActionExtension[] = [];
  for (const path of paths) {
    let text: string;
    try {
      text = await readFile(path, 'utf8');
    } catch (error) {
      throw new WorkspaceError('EXTENSION_INVALID', `cannot read extension "${path}"`, error);
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text) as unknown;
    } catch (error) {
      throw new WorkspaceError('EXTENSION_INVALID', `extension "${path}" is not valid JSON`, error);
    }
    const validation = validateActionExtension(parsed, { presetIds: PRESET_ACTION_IDS, extensionIds });
    if (!validation.ok) {
      throw new WorkspaceError('EXTENSION_INVALID', `extension "${path}" is invalid`, {
        path,
        issues: validation.issues,
      });
    }
    const extension = parsed as ActionExtension; // validateActionExtension proved the pxs-action-ext/2.0 shape.
    loaded.push(extension);
    extensionIds.push(extension.id);
  }
  if (inline.length + loaded.length > 8) {
    throw new WorkspaceError('EXTENSION_INVALID', 'at most 8 action extensions are allowed (inline plus files)', {
      count: inline.length + loaded.length,
      limit: 8,
    });
  }
  return loaded;
}

async function assertEmptyDirectory(out: string): Promise<void> {
  try {
    const entries = await readdir(out);
    if (entries.length > 0) {
      throw new WorkspaceError('EXPORT_OUT_NOT_EMPTY', `output directory "${out}" is not empty`, {
        out,
        entries: entries.sort(compareStrings),
      });
    }
  } catch (error) {
    if (error instanceof WorkspaceError) throw error;
    if (typeof error === 'object' && error !== null && 'code' in error) {
      if (error.code === 'ENOENT') return;
      if (error.code === 'ENOTDIR') {
        throw new WorkspaceError('EXPORT_OUT_NOT_EMPTY', `output path "${out}" is not a directory`, { out });
      }
    }
    throw error;
  }
}

function fillBackground(
  width: number,
  height: number,
  background: readonly [number, number, number, number],
): Uint8Array {
  const rgba = new Uint8Array(width * height * 4);
  if (background[3] !== 0) {
    for (let offset = 0; offset < rgba.length; offset += 4) {
      rgba[offset] = background[0];
      rgba[offset + 1] = background[1];
      rgba[offset + 2] = background[2];
      rgba[offset + 3] = background[3];
    }
  }
  return rgba;
}

function paintFrame(
  target: Uint8Array,
  targetWidth: number,
  frame: V2Frame,
  scale: number,
  originX: number,
  originY: number,
): void {
  const source = frame.rgba;
  for (let y = 0; y < 64; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      const at = (y * 64 + x) * 4;
      if (source[at + 3] === 0) continue;
      for (let dy = 0; dy < scale; dy += 1) {
        for (let dx = 0; dx < scale; dx += 1) {
          const targetAt = ((originY + y * scale + dy) * targetWidth + originX + x * scale + dx) * 4;
          target[targetAt] = source[at]!;
          target[targetAt + 1] = source[at + 1]!;
          target[targetAt + 2] = source[at + 2]!;
          target[targetAt + 3] = source[at + 3]!;
        }
      }
    }
  }
}

function buildFrameTile(
  frame: V2Frame,
  scale: number,
  background: readonly [number, number, number, number],
): Uint8Array {
  const cell = 64 * scale;
  const rgba = fillBackground(cell, cell, background);
  paintFrame(rgba, cell, frame, scale, 0, 0);
  return rgba;
}

function buildAsepriteFrames(actions: readonly ActionInfo[], cell: number): Record<string, unknown> {
  const frames: Record<string, unknown> = {};
  for (const action of actions) {
    for (const frame of action.frames) {
      frames[frame.file] = {
        frame: { ...frame.rect },
        rotated: false,
        trimmed: false,
        spriteSourceSize: { x: 0, y: 0, w: cell, h: cell },
        sourceSize: { w: cell, h: cell },
        duration: frame.frame.durationMs,
      };
    }
  }
  return frames;
}

function buildGodot(sheetFile: string, actions: readonly ActionInfo[]): string {
  const frameCount = actions.reduce((total, action) => total + action.frames.length, 0);
  const lines: string[] = [
    `[gd_resource type="SpriteFrames" load_steps=${String(1 + frameCount + 1)} format=3]`,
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
  const animationBlocks = actions.map((action) => {
    const frameBlocks = action.frames.map((frame) => [
      '{',
      `"duration": ${frame.frame.durationMs.toFixed(1)},`,
      `"texture": SubResource("AtlasTexture_${action.id}_${String(frame.index)}")`,
      '}',
    ].join('\n'));
    return [
      '{',
      `"frames": [${frameBlocks.join(', ')}],`,
      `"loop": ${action.loop ? 'true' : 'false'},`,
      `"name": &"${action.id}",`,
      '"speed": 1000.0',
      '}',
    ].join('\n');
  });
  lines.push('[resource]', `animations = [${animationBlocks.join(', ')}]`);
  return `${lines.join('\n')}\n`;
}

export async function exportCharacter(source: ExportSource, options: ExportOptions): Promise<ExportResult> {
  if (options.slotsFile !== undefined) {
    throw new WorkspaceError('WORKSPACE_INVALID', '--slots-file is only supported for rig character exports', {
      slotsFile: options.slotsFile,
    });
  }
  if (
    (options.scale !== 1 && options.scale !== 2 && options.scale !== 4)
    || !Number.isInteger(options.padding)
    || options.padding < 0
    || options.padding > 16
  ) {
    throw new WorkspaceError('WORKSPACE_INVALID', 'export scale or padding is invalid', {
      scale: options.scale,
      padding: options.padding,
    });
  }
  const background = parseBackground(options.background);
  await assertEmptyDirectory(options.out);

  const bundle = await loadSource(source);
  const validation = validateV2Bundle(bundle);
  if (!validation.ok) {
    throw new WorkspaceError('VALIDATION_FAILED', 'character bundle failed validation', { issues: validation.issues });
  }
  const inlineExtensions: readonly ActionExtension[] = bundle.actionExtensions ?? [];
  const fileExtensions = await loadFileExtensions(options.extensions, inlineExtensions);
  const mergedBundle: V2Bundle = fileExtensions.length > 0
    ? { ...bundle, actionExtensions: [...inlineExtensions, ...fileExtensions] }
    : bundle;
  const character = compileCharacter(mergedBundle, options.facing, options.hideEquipment);

  const extensionIdSet = new Set<string>([
    ...inlineExtensions.map((extension) => extension.id),
    ...fileExtensions.map((extension) => extension.id),
  ]);
  const presetOrder = PRESET_ACTION_IDS.filter((id) => Object.hasOwn(character.frames, id));
  const extensionOrder = [...extensionIdSet]
    .filter((id) => Object.hasOwn(character.frames, id))
    .sort(compareStrings);
  const fullOrder = [...presetOrder, ...extensionOrder];
  let effectiveIds = fullOrder;
  if (options.actions !== undefined) {
    const available = new Set(fullOrder);
    for (const actionId of options.actions) {
      if (!available.has(actionId)) {
        throw new WorkspaceError('ACTION_UNKNOWN', `unknown action id "${actionId}"`, {
          action: actionId,
          available: fullOrder,
        });
      }
    }
    const selected = new Set(options.actions);
    effectiveIds = fullOrder.filter((id) => selected.has(id));
  }
  if (effectiveIds.length === 0) {
    throw new WorkspaceError('ACTION_UNKNOWN', 'no action ids selected', { actions: options.actions ?? [] });
  }

  const cell = 64 * options.scale;
  const padding = options.padding;
  const maxFrames = effectiveIds.reduce(
    (max, actionId) => Math.max(max, character.frames[actionId]!.frames.length),
    0,
  );
  const rows = effectiveIds.length;
  const layout: 'strip' | 'grid' = rows === 1 ? 'strip' : 'grid';
  const sheetFile = layout === 'strip' ? `${bundle.id}-${effectiveIds[0]!}.png` : `${bundle.id}.png`;
  const sheetWidth = maxFrames * cell + Math.max(0, maxFrames - 1) * padding;
  const sheetHeight = rows * cell + Math.max(0, rows - 1) * padding;
  const actions: ActionInfo[] = effectiveIds.map((actionId, row) => {
    const entry = character.frames[actionId]!;
    return {
      id: actionId,
      source: (PRESET_ACTION_IDS as readonly string[]).includes(actionId) ? 'preset' : 'extension',
      loop: entry.loop,
      row,
      frames: entry.frames.map((frame, index) => ({
        index,
        frame,
        file: `${actionId}/${String(index).padStart(3, '0')}.png`,
        rect: { x: index * (cell + padding), y: row * (cell + padding), w: cell, h: cell },
      })),
    };
  });

  const formats = new Set(options.formats);
  // Metadata formats reference the sheet image; include the sheet when png is not explicitly selected.
  if (formats.has('aseprite') || formats.has('texturepacker') || formats.has('godot')) formats.add('png');
  const outputs: PendingFile[] = [];

  if (formats.has('png')) {
    const sheet = fillBackground(sheetWidth, sheetHeight, background);
    for (const action of actions) {
      for (const frame of action.frames) {
        paintFrame(sheet, sheetWidth, frame.frame, options.scale, frame.rect.x, frame.rect.y);
      }
    }
    outputs.push({ path: sheetFile, data: encodePng(sheetWidth, sheetHeight, sheet) });
  }

  if (formats.has('gif')) {
    for (const action of actions) {
      const frames = action.frames.map((frame) => ({
        rgba: buildFrameTile(frame.frame, options.scale, background),
        delayMs: frame.frame.durationMs,
      }));
      outputs.push({
        path: `${bundle.id}-${action.id}.gif`,
        data: encodeGif(frames, cell, cell, {
          loop: action.loop ? 'infinite' : 'once',
          transparent: background[3] === 0,
        }),
      });
    }
  }

  if (formats.has('frames')) {
    for (const action of actions) {
      for (const frame of action.frames) {
        const tile = buildFrameTile(frame.frame, options.scale, background);
        outputs.push({ path: frame.file, data: encodePng(cell, cell, tile) });
      }
    }
  }

  const framesDoc = buildAsepriteFrames(actions, cell);
  if (formats.has('aseprite')) {
    let frameCursor = 0;
    const frameTags = actions.map((action) => {
      const from = frameCursor;
      frameCursor += action.frames.length;
      return {
        name: action.id,
        from,
        to: frameCursor - 1,
        direction: 'forward',
        repeat: action.loop ? 'infinite' : '1',
      };
    });
    const document = {
      frames: framesDoc,
      meta: {
        image: sheetFile,
        format: 'RGBA8888',
        size: { w: sheetWidth, h: sheetHeight },
        scale: String(options.scale),
        frameTags,
      },
    };
    outputs.push({ path: `${bundle.id}.aseprite.json`, data: UTF8.encode(JSON.stringify(document)) });
  }

  if (formats.has('texturepacker')) {
    const animations: Record<string, string[]> = {};
    for (const action of actions) animations[action.id] = action.frames.map((frame) => frame.file);
    const document = {
      frames: framesDoc,
      animations,
      meta: {
        image: sheetFile,
        format: 'RGBA8888',
        size: { w: sheetWidth, h: sheetHeight },
        scale: String(options.scale),
      },
    };
    outputs.push({ path: `${bundle.id}.texturepacker.json`, data: UTF8.encode(JSON.stringify(document)) });
  }

  if (formats.has('godot')) {
    outputs.push({ path: `${bundle.id}.godot.tres`, data: UTF8.encode(buildGodot(sheetFile, actions)) });
  }

  const fileRecords: ExportFile[] = outputs
    .map((file) => ({ path: file.path, bytes: file.data.byteLength, sha256: sha256(file.data) }))
    .sort((left, right) => compareStrings(left.path, right.path));

  const manifest: ExportManifest = {
    schema: 'pxs-gen/export-manifest/1',
    bundleId: bundle.id,
    contentHash: character.contentHash,
    base: character.baseId,
    actionLib: character.actionLib,
    canvas: character.canvas,
    groundY: character.groundY,
    options: {
      facing: options.facing,
      hideEquipment: options.hideEquipment,
      scale: options.scale,
      padding: options.padding,
      background: options.background,
      actions: effectiveIds,
      extensions: fileExtensions.map((extension) => extension.id),
    },
    sheet: formats.has('png')
      ? { file: sheetFile, layout, width: sheetWidth, height: sheetHeight }
      : null,
    actions: actions.map((action) => ({
      id: action.id,
      source: action.source,
      loop: action.loop,
      frames: action.frames.map((frame) => ({
        index: frame.index,
        file: frame.file,
        durationMs: frame.frame.durationMs,
        rect: { ...frame.rect },
      })),
    })),
    files: fileRecords,
  };

  let manifestBytes: Uint8Array | null = null;
  if (formats.has('manifest')) {
    manifestBytes = UTF8.encode(canonicalStringify(manifest));
    outputs.push({ path: `${bundle.id}.export.json`, data: manifestBytes });
  }

  if (formats.has('zip')) {
    const entries: Array<{ name: string; data: Uint8Array }> = [
      { name: 'character.json', data: UTF8.encode(canonicalStringify(bundle)) },
    ];
    const zipExtensions = [...fileExtensions].sort((left, right) => compareStrings(left.id, right.id));
    for (const extension of zipExtensions) {
      entries.push({
        name: `extensions/${extension.id}.json`,
        data: UTF8.encode(canonicalStringify(extension)),
      });
    }
    if (manifestBytes !== null) entries.push({ name: 'export/manifest.json', data: manifestBytes });
    outputs.push({ path: `${bundle.id}.zip`, data: encodeZip(entries) });
  }

  for (const output of outputs) {
    const target = join(options.out, ...output.path.split('/'));
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, output.data);
  }
  return { directory: options.out, manifest, files: fileRecords };
}
