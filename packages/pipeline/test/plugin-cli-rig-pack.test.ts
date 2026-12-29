import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import {
  ARCH_GRID,
  ARCH_GRID_1X2,
  ARCH_GRID_2X4,
  SIDE_CHIBI_64_ACTION_PRESETS,
  buildRigPack,
  canonicalStringify,
  encodePng,
  parseRigPackSpecs,
  type ActionSpec,
  type RawActionInput,
  type RigCharacterBundle,
  type RigPackSummary,
  type SerializedActionDirection,
} from '../src/index.ts';

type RgbTuple = readonly [number, number, number];
type Rgba4 = readonly [number, number, number, number];

const MAGENTA: Rgba4 = [255, 0, 255, 255];
const SKIN_MID: Rgba4 = [224, 174, 138, 255];
const EYE_DARK: Rgba4 = [24, 24, 34, 255];
const EYE_WHITE: Rgba4 = [250, 250, 248, 255];
const COMPLETE_COLORS: Rgba4[] = Array.from({ length: 20 }, (_, i) => {
  const r = 20 + ((i * 37) % 190);
  const g = 55 + ((i * 53) % 175);
  const b = 30 + ((i * 71) % 160);
  // Avoid the soft-magenta key so every fixture color survives extraction.
  const safeG = r > 130 && b > 120 && g < Math.min(r, b) - 20 ? Math.min(240, Math.max(r, b)) : g;
  return [r, safeG, b, 255] as const;
});

function blank(width: number, height: number): { width: number; height: number; rgba: Uint8Array } {
  return { width, height, rgba: new Uint8Array(width * height * 4) };
}

function solid(width: number, height: number, color: Rgba4): { width: number; height: number; rgba: Uint8Array } {
  const img = blank(width, height);
  for (let i = 0; i < width * height; i += 1) img.rgba.set(color, i * 4);
  return img;
}

/** Paints a crisp 1x4 side_chibi_64 sheet with 20+ colors upscaled so autoPitch recovers exact cells. */
function makeSideSheet(): Buffer {
  const cfg = ARCH_GRID.side_chibi_64;
  const [gw, gh] = cfg.grid;
  const scale = 6;
  const img = solid(gw, gh, MAGENTA);
  const paint = (frame: number, cx: number, cy: number, color: Rgba4): void => {
    const center = cfg.centers[frame]!;
    const gx = center - Math.floor(cfg.cell / 2) + cx;
    const gy = cfg.base_y - cfg.foot_y + cy;
    if (gx < 0 || gx >= gw || gy < 0 || gy >= gh) return;
    img.rgba.set(color, (gy * gw + gx) * 4);
  };
  for (let frame = 0; frame < 4; frame += 1) {
    for (let y = 14; y < 60; y += 1) {
      for (let x = 22; x < 42; x += 1) paint(frame, x, y, SKIN_MID);
    }
    paint(frame, 28, 25, EYE_WHITE);
    paint(frame, 34, 25, EYE_WHITE);
    for (let y = 26; y <= 28; y += 1) {
      paint(frame, 28, y, EYE_DARK);
      paint(frame, 34, y, EYE_DARK);
    }
    let colorIndex = 0;
    for (let y = 32; y < 60; y += 2) {
      for (let x = 24; x < 40; x += 2) {
        const color = COMPLETE_COLORS[colorIndex % COMPLETE_COLORS.length]!;
        colorIndex += 1;
        for (let dy = 0; dy < 2; dy += 1) {
          for (let dx = 0; dx < 2; dx += 1) paint(frame, x + dx, y + dy, color);
        }
      }
    }
  }
  const width = gw * scale;
  const height = gh * scale;
  const scaled = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    const sy = Math.floor(y / scale);
    for (let x = 0; x < width; x += 1) {
      const sx = Math.floor(x / scale);
      const source = (sy * gw + sx) * 4;
      scaled.set(img.rgba.subarray(source, source + 4), (y * width + x) * 4);
    }
  }
  return Buffer.from(encodePng(width, height, scaled));
}

/** Paints a crisp 2x4 studio_64 sheet at native virtual-grid pitch. */
function makeStudioSheet(): Buffer {
  const cfg = ARCH_GRID_2X4.studio_64;
  const [gw, gh] = cfg.grid;
  const img = solid(gw, gh, MAGENTA);
  for (let frame = 0; frame < 8; frame += 1) {
    const row = Math.floor(frame / 4);
    const col = frame % 4;
    const center = cfg.centers[col]!;
    const left = center - Math.floor(cfg.cell / 2);
    const top = cfg.row_base_y[row]! - cfg.foot_y;
    const paint = (cx: number, cy: number, color: Rgba4): void => {
      const gx = left + cx;
      const gy = top + cy;
      if (gx < 0 || gx >= gw || gy < 0 || gy >= gh) return;
      img.rgba.set(color, (gy * gw + gx) * 4);
    };
    for (let y = 16; y < 58; y += 1) {
      for (let x = 22; x < 42; x += 1) paint(x, y, SKIN_MID);
    }
    paint(28, 25, EYE_DARK);
    paint(35, 25, EYE_DARK);
    for (let y = 30; y < 58; y += 2) {
      for (let x = 24; x < 40; x += 2) {
        paint(x, y, COMPLETE_COLORS[((x + y) / 2) % COMPLETE_COLORS.length]!);
      }
    }
  }
  return Buffer.from(encodePng(img.width, img.height, img.rgba));
}

/** Paints a heroic_128 1x4 card with one distinct color block per frame. */
function makeHeroicCard(colors: readonly RgbTuple[]): Buffer {
  const cfg = ARCH_GRID.heroic_128;
  const [gw, gh] = cfg.grid;
  const scale = 4;
  const width = gw * scale;
  const height = gh * scale;
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) rgba.set(MAGENTA, i * 4);
  const fill = (x0: number, y0: number, x1: number, y1: number, color: RgbTuple): void => {
    for (let vy = y0; vy <= y1; vy += 1) {
      for (let vx = x0; vx <= x1; vx += 1) {
        for (let y = vy * scale; y < (vy + 1) * scale; y += 1) {
          for (let x = vx * scale; x < (vx + 1) * scale; x += 1) {
            rgba.set([color[0], color[1], color[2], 255], (y * width + x) * 4);
          }
        }
      }
    }
  };
  colors.forEach((color, frame) => {
    const center = cfg.centers[frame]!;
    fill(center - 8, cfg.base_y - 24, center + 7, cfg.base_y - 1, color);
  });
  return Buffer.from(encodePng(width, height, rgba));
}

function customActionSpec(): ActionSpec {
  const spec = structuredClone(SIDE_CHIBI_64_ACTION_PRESETS.idle!);
  spec.id = 'dash';
  spec.frameDurationMs = 175;
  spec.loop = false;
  spec.preserveAirLift = true;
  return spec;
}

function collectIndexedLayers(value: unknown): Array<Record<string, unknown>> {
  const layers: Array<Record<string, unknown>> = [];
  const visit = (node: unknown): void => {
    if (node === null || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }
    const record = node as Record<string, unknown>;
    if (typeof record.indices === 'string') {
      layers.push(record);
      return;
    }
    for (const child of Object.values(record)) visit(child);
  };
  visit(value);
  return layers;
}

function assertRleLayers(bundle: RigCharacterBundle): void {
  const layers = collectIndexedLayers(bundle);
  assert.ok(layers.length > 0, 'bundle must contain indexed layers');
  for (const layer of layers) assert.equal(layer.codec, 'rle-b64/1');
}

async function withTemp<T>(prefix: string, fn: (root: string) => Promise<T>): Promise<T> {
  const root = await mkdtemp(join(tmpdir(), prefix));
  try {
    return await fn(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test('parseRigPackSpecs supports all four frozen spec forms', async () => {
  await withTemp('pxs-rig-pack-parse-', async (root) => {
    const resolvePath = (path: string): string => join(root, path);
    const sidePath = join(root, 'side.png');
    const studioPath = join(root, 'studio.png');
    const h0Path = join(root, 'h0.png');
    const h1Path = join(root, 'h1.png');
    const actionPath = join(root, 'dash.json');
    const customSpec = customActionSpec();
    await Promise.all([
      writeFile(sidePath, makeSideSheet()),
      writeFile(studioPath, makeStudioSheet()),
      writeFile(h0Path, makeHeroicCard([[240, 50, 50], [236, 54, 54], [50, 50, 240], [240, 240, 50]])),
      writeFile(h1Path, makeHeroicCard([[240, 150, 40], [40, 200, 200], [30, 30, 30], [240, 240, 240]])),
      writeFile(actionPath, JSON.stringify(customSpec)),
    ]);

    const preset = SIDE_CHIBI_64_ACTION_PRESETS.idle!;
    const [presetAction] = parseRigPackSpecs(['idle=side.png'], 'side_chibi_64', resolvePath);
    assert.equal(presetAction?.id, 'idle');
    assert.equal(presetAction?.baseRawPath, sidePath);
    assert.deepEqual(presetAction?.keyframes, preset);
    assert.equal(presetAction?.preserveAirLift, preset.preserveAirLift);
    assert.equal(presetAction?.directions, undefined);

    const [customAction] = parseRigPackSpecs(['dash=side.png@dash.json'], 'side_chibi_64', resolvePath);
    assert.equal(customAction?.id, 'dash');
    assert.equal(customAction?.baseRawPath, sidePath);
    assert.deepEqual(customAction?.keyframes, customSpec);
    assert.equal(customAction?.preserveAirLift, true);

    const studioActions = parseRigPackSpecs(
      ['walk:N=studio.png', 'walk:S=studio.png', 'walk:E=studio.png'],
      'studio_64',
      resolvePath,
    );
    assert.equal(studioActions.length, 1);
    const studioAction = studioActions[0]!;
    assert.equal(studioAction.id, 'walk');
    assert.deepEqual(Object.keys(studioAction.directions ?? {}), ['S', 'E', 'N']);
    for (const direction of ['S', 'E', 'N']) {
      const input = studioAction.directions![direction]!;
      assert.equal(input.baseRawPath, studioPath);
      assert.equal(input.baseRawPaths, undefined);
    }

    const isoCanonical = ['S', 'SE', 'E', 'NE', 'N'];
    const heroicActions = parseRigPackSpecs(
      isoCanonical.map((direction) => `walk:${direction}=h0.png,h1.png`),
      'heroic_128_iso8',
      resolvePath,
    );
    assert.equal(heroicActions.length, 1);
    const heroicAction = heroicActions[0]!;
    assert.deepEqual(Object.keys(heroicAction.directions ?? {}), isoCanonical);
    for (const direction of isoCanonical) {
      const input = heroicAction.directions![direction]!;
      assert.deepEqual(input.baseRawPaths, [h0Path, h1Path]);
      assert.equal(input.baseRawPath, undefined);
    }
  });
});

test('buildRigPack compiles a complete 24-color side pack with outfit mapping and deterministic canonical JSON', async () => {
  await withTemp('pxs-rig-pack-side-', async (root) => {
    const resolvePath = (path: string): string => join(root, path);
    const sidePath = join(root, 'side.png');
    const actionPath = join(root, 'dash.json');
    await Promise.all([
      writeFile(sidePath, makeSideSheet()),
      writeFile(actionPath, JSON.stringify(customActionSpec())),
    ]);

    const specs = ['idle=side.png', 'dash=side.png@dash.json'];
    const actions = parseRigPackSpecs(specs, 'side_chibi_64', resolvePath);
    const out = join(root, 'nested', 'dir', 'rig.json');
    const { bundle, summary } = await buildRigPack({
      id: 'rig_pack_side',
      profile: 'side_chibi_64',
      actions,
      out,
      outfitId: 'knight',
      outfitLabel: 'Knight',
    });

    const fileText = await readFile(out, 'utf8');
    assert.equal(fileText, canonicalStringify(bundle));
    assert.equal(summary.bytes, Buffer.byteLength(fileText, 'utf8'));
    assert.deepEqual(Object.keys(summary), [
      'id',
      'profile',
      'out',
      'bytes',
      'layerCount',
      'actions',
      'directions',
      'maxLeakPct',
      'floatingFootAlerts',
    ]);
    assert.equal(summary.id, 'rig_pack_side');
    assert.equal(summary.profile, 'side_chibi_64');
    assert.equal(summary.out, out);
    assert.deepEqual(summary.actions, ['dash', 'idle']);
    assert.deepEqual(summary.directions, ['R']);
    assert.equal(summary.maxLeakPct, 0);
    assert.equal(summary.floatingFootAlerts, 0);
    assert.equal(summary.layerCount, 10, 'two base strips + two actions x four outfit frames');
    assert.equal(summary.layerCount, collectIndexedLayers(bundle).length);

    assert.equal(bundle.schemaVersion, 'pxs-rig-character/1');
    assert.deepEqual(Object.keys(bundle.actions), ['dash', 'idle']);
    assert.deepEqual(bundle.outfits.knight, { id: 'knight', label: 'Knight', composition: 'complete' });
    assert.equal(bundle.defaultOutfit, 'knight');
    assert.ok(bundle.telemetry.palette.colors > 16 && bundle.telemetry.palette.colors <= 24);
    assertRleLayers(bundle);

    for (const action of Object.values(bundle.actions)) {
      assert.equal('hairLayers' in action, false);
      assert.equal(action.directions, undefined);
      const outfitSet = action.outfits!.knight!;
      assert.equal(outfitSet.frames.length, 4);
      assert.ok(outfitSet.palette.length > 16 && outfitSet.palette.length <= 24);
    }
    const idleAction = bundle.actions.idle!;
    assert.equal(idleAction.frameDurationMs, SIDE_CHIBI_64_ACTION_PRESETS.idle!.frameDurationMs);
    assert.equal(idleAction.loop, SIDE_CHIBI_64_ACTION_PRESETS.idle!.loop);
    assert.deepEqual(idleAction.taxonomy, SIDE_CHIBI_64_ACTION_PRESETS.idle!.taxonomy);
    const dashAction = bundle.actions.dash!;
    assert.equal(dashAction.frameDurationMs, 175);
    assert.equal(dashAction.loop, false);
    if (dashAction.directions !== undefined) throw new Error('dash must be single-direction');
    assert.equal(dashAction.strip.codec, 'rle-b64/1');

    // Reversing spec order must still write byte-identical canonical JSON and deep-equal bundles.
    const reversedActions = parseRigPackSpecs([...specs].reverse(), 'side_chibi_64', resolvePath);
    const secondOut = join(root, 'second.json');
    const second = await buildRigPack({
      id: 'rig_pack_side',
      profile: 'side_chibi_64',
      actions: reversedActions,
      out: secondOut,
      outfitId: 'knight',
      outfitLabel: 'Knight',
    });
    assert.deepEqual(second.bundle, bundle);
    assert.equal(await readFile(secondOut, 'utf8'), fileText);
    assert.equal(second.summary.bytes, summary.bytes);
    assert.deepEqual(second.summary.actions, summary.actions);
  });
});

test('buildRigPack compiles a multi-direction 2x4 studio_64 action', async () => {
  await withTemp('pxs-rig-pack-studio-', async (root) => {
    const resolvePath = (path: string): string => join(root, path);
    const studioPath = join(root, 'studio.png');
    await writeFile(studioPath, makeStudioSheet());
    const actions = parseRigPackSpecs(
      ['walk:N=studio.png', 'walk:S=studio.png', 'walk:E=studio.png'],
      'studio_64',
      resolvePath,
    );
    const out = join(root, 'studio-rig.json');
    const { bundle, summary } = await buildRigPack({
      id: 'rig_pack_studio',
      profile: 'studio_64',
      actions,
      out,
    });

    const action = bundle.actions.walk!;
    const actionDirections = action.directions;
    assert.ok(actionDirections, 'studio_64 walk must serialize as multi-direction');
    assert.deepEqual(Object.keys(actionDirections), ['S', 'E', 'N']);
    assert.equal('hairLayers' in action, false);
    for (const direction of ['S', 'E', 'N']) {
      const view: SerializedActionDirection = actionDirections[direction]!;
      assert.deepEqual([view.strip.width, view.strip.height], [64 * 8, 64]);
      assert.equal(view.strip.codec, 'rle-b64/1');
      assert.equal(view.sockets.length, 8);
    }
    assert.equal(bundle.telemetry.palette.colors <= 24, true);
    assertRleLayers(bundle);

    const summaryShape: RigPackSummary = summary;
    assert.equal(summaryShape.id, 'rig_pack_studio');
    assert.equal(summaryShape.profile, 'studio_64');
    assert.equal(summaryShape.out, out);
    assert.equal(summaryShape.bytes, Buffer.byteLength(await readFile(out, 'utf8'), 'utf8'));
    assert.deepEqual(summaryShape.actions, ['walk']);
    assert.deepEqual(summaryShape.directions, ['E', 'N', 'S']);
    assert.equal(summaryShape.layerCount, 3);
    assert.equal(typeof summaryShape.maxLeakPct, 'number');
    assert.ok(summaryShape.maxLeakPct >= 0);
    assert.equal(typeof summaryShape.floatingFootAlerts, 'number');
    assert.ok(Number.isInteger(summaryShape.floatingFootAlerts));
    assert.equal(await readFile(out, 'utf8'), canonicalStringify(bundle));
  });
});

test('buildRigPack stitches heroic_128 and heroic_128_iso8 dual-card periods into eight frames', async () => {
  await withTemp('pxs-rig-pack-heroic-', async (root) => {
    const resolvePath = (path: string): string => join(root, path);
    const h0 = join(root, 'h0.png');
    const h1 = join(root, 'h1.png');
    await Promise.all([
      writeFile(h0, makeHeroicCard([[240, 50, 50], [236, 54, 54], [50, 50, 240], [240, 240, 50]])),
      writeFile(h1, makeHeroicCard([[240, 150, 40], [40, 200, 200], [30, 30, 30], [240, 240, 240]])),
    ]);
    const canonicalByProfile: Record<string, string[]> = {
      heroic_128: ['S', 'E', 'N'],
      heroic_128_iso8: ['S', 'SE', 'E', 'NE', 'N'],
    };

    for (const [profileId, canonical] of Object.entries(canonicalByProfile)) {
      const actions = parseRigPackSpecs(
        canonical.map((direction) => `walk:${direction}=h0.png,h1.png`),
        profileId,
        resolvePath,
      );
      const out = join(root, `${profileId}.json`);
      const { bundle, summary } = await buildRigPack({
        id: `rig_pack_${profileId}`,
        profile: profileId,
        actions,
        out,
      });
      const action = bundle.actions.walk!;
      const actionDirections = action.directions;
      assert.ok(actionDirections, `${profileId} walk must be multi-direction`);
      assert.deepEqual(Object.keys(actionDirections), canonical);
      assert.equal('hairLayers' in action, false);
      for (const direction of canonical) {
        const view: SerializedActionDirection = actionDirections[direction]!;
        assert.deepEqual([view.strip.width, view.strip.height], [128 * 8, 128]);
        assert.equal(view.strip.codec, 'rle-b64/1');
        assert.equal(view.sockets.length, 8);
      }
      assertRleLayers(bundle);
      assert.deepEqual(summary.actions, ['walk']);
      assert.deepEqual(summary.directions, [...canonical].sort());
      assert.equal(summary.layerCount, canonical.length);
      assert.equal(summary.bytes, Buffer.byteLength(await readFile(out, 'utf8'), 'utf8'));
      assert.equal(typeof summary.maxLeakPct, 'number');
      assert.ok(Number.isFinite(summary.maxLeakPct) && summary.maxLeakPct >= 0);
      assert.equal(typeof summary.floatingFootAlerts, 'number');
      assert.ok(Number.isInteger(summary.floatingFootAlerts) && summary.floatingFootAlerts >= 0);
    }
  });
});

test('parseRigPackSpecs and buildRigPack reject malformed specs, unknown actions, missing files, and unsupported directions', async () => {
  await withTemp('pxs-rig-pack-errors-', async (root) => {
    const resolvePath = (path: string): string => join(root, path);
    await Promise.all([
      writeFile(join(root, 'side.png'), makeSideSheet()),
      writeFile(join(root, 'studio.png'), makeStudioSheet()),
      writeFile(join(root, 'h0.png'), makeHeroicCard([[240, 50, 50], [236, 54, 54], [50, 50, 240], [240, 240, 50]])),
      writeFile(join(root, 'bad.json'), '{not json'),
      writeFile(join(root, 'wrong-schema.json'), JSON.stringify({ ...customActionSpec(), schemaVersion: 'pxs-action/2' })),
      writeFile(join(root, 'wrong-profile.json'), JSON.stringify({ ...customActionSpec(), profile: 'studio_64' })),
      writeFile(join(root, 'wrong-frames.json'), JSON.stringify({ ...customActionSpec(), frames: [] })),
    ]);

    const malformedCases: Array<[string, RegExp]> = [
      ['idle', /malformed action spec/],
      ['=side.png', /malformed action spec/],
      ['idle=', /malformed action spec/],
      ['idle=side.png@', /malformed action spec/],
      ['idle:R=side.png', /requires a multi-direction 2x4 profile/],
    ];
    for (const [spec, pattern] of malformedCases) {
      assert.throws(() => parseRigPackSpecs([spec], 'side_chibi_64', resolvePath), pattern, spec);
    }

    assert.throws(
      () => parseRigPackSpecs(['idle=side.png'], 'unknown_profile', resolvePath),
      /unsupported rig profile: unknown_profile/,
    );
    assert.throws(
      () => parseRigPackSpecs(['nope=side.png'], 'side_chibi_64', resolvePath),
      /unknown action "nope" for profile side_chibi_64/,
    );
    assert.throws(
      () => parseRigPackSpecs(['idle=missing.png'], 'side_chibi_64', resolvePath),
      /missing raw sheet "missing\.png"/,
    );
    assert.throws(
      () => parseRigPackSpecs(['idle=side.png@missing.json'], 'side_chibi_64', resolvePath),
      /missing action spec "missing\.json"/,
    );
    assert.throws(
      () => parseRigPackSpecs(['dash=side.png@bad.json'], 'side_chibi_64', resolvePath),
      /invalid action spec "bad\.json": not valid JSON/,
    );
    assert.throws(
      () => parseRigPackSpecs(['dash=side.png@wrong-schema.json'], 'side_chibi_64', resolvePath),
      /invalid action spec "wrong-schema\.json": schemaVersion must be "pxs-action\/1"/,
    );
    assert.throws(
      () => parseRigPackSpecs(['dash=side.png@wrong-profile.json'], 'side_chibi_64', resolvePath),
      /invalid action spec "wrong-profile\.json": profile must be "side_chibi_64"/,
    );
    assert.throws(
      () => parseRigPackSpecs(['dash=side.png@wrong-frames.json'], 'side_chibi_64', resolvePath),
      /invalid action spec "wrong-frames\.json": frames must be a non-empty array/,
    );
    assert.throws(
      () => parseRigPackSpecs(['idle=side.png', 'idle=side.png'], 'side_chibi_64', resolvePath),
      /duplicate action spec for action "idle"/,
    );

    assert.throws(
      () => parseRigPackSpecs(['walk:S=studio.png'], 'studio_64', resolvePath),
      /action "walk" is missing canonical direction\(s\) E, N/,
    );
    assert.throws(
      () => parseRigPackSpecs(['walk:W=studio.png', 'walk:S=studio.png', 'walk:E=studio.png', 'walk:N=studio.png'], 'studio_64', resolvePath),
      /direction "W" is not canonical for profile studio_64/,
    );
    assert.throws(
      () => parseRigPackSpecs(['walk:Q=studio.png'], 'studio_64', resolvePath),
      /unsupported direction "Q" for profile studio_64/,
    );
    assert.throws(
      () => parseRigPackSpecs(['walk:S=missing.png', 'walk:E=studio.png', 'walk:N=studio.png'], 'studio_64', resolvePath),
      /missing raw sheet "missing\.png"/,
    );
    assert.throws(
      () => parseRigPackSpecs(
        ['walk:S=studio.png', 'walk:E=studio.png', 'walk:N=studio.png', 'walk:S=studio.png'],
        'studio_64',
        resolvePath,
      ),
      /duplicate action spec for action "walk" direction "S"/,
    );
    assert.throws(
      () => parseRigPackSpecs(
        ['walk:S=h0.png,h0.png', 'walk:E=studio.png', 'walk:N=studio.png'],
        'studio_64',
        resolvePath,
      ),
      /dual-card action spec .* is only supported for heroic_128, heroic_128_iso8, heroic_256, and heroic_256_iso8/,
    );
    assert.throws(
      () => parseRigPackSpecs(['walk:R=side.png'], 'side_chibi_64', resolvePath),
      /requires a multi-direction 2x4 profile/,
    );
    assert.throws(
      () => parseRigPackSpecs(['walk:S=h0.png', 'walk:E=h0.png,h0.png', 'walk:N=h0.png'], 'heroic_128', resolvePath),
      /action "walk" mixes single-card and dual-card specs/,
    );
    const validActions = parseRigPackSpecs(['idle=side.png'], 'side_chibi_64', resolvePath);
    await assert.rejects(
      () => buildRigPack({ id: 'bad', profile: 'unknown_profile', actions: validActions, out: join(root, 'x.json') }),
      /unsupported rig profile: unknown_profile/,
    );
    await assert.rejects(
      () => buildRigPack({ id: '', profile: 'side_chibi_64', actions: validActions, out: join(root, 'x.json') }),
      /character id must be a non-empty string/,
    );
    await assert.rejects(
      () => buildRigPack({ id: 'bad', profile: 'side_chibi_64', actions: [], out: join(root, 'x.json') }),
      /at least one action is required/,
    );
    await assert.rejects(
      () => buildRigPack({
        id: 'bad',
        profile: 'side_chibi_64',
        actions: validActions as RawActionInput[],
        out: join(root, 'x.json'),
        outfitId: '',
      }),
      /outfit id must be a non-empty string/,
    );
  });
});

test('buildRigPack compiles heroic_128 and heroic_128_iso8 single-card 2x4 sheets', async () => {
  const makeHeroic2x4Sheet = (colors: readonly RgbTuple[]): Buffer => {
    const cfg = ARCH_GRID_2X4.heroic_128;
    const [gw, gh] = cfg.grid;
    const scale = 4;
    const width = gw * scale;
    const height = gh * scale;
    const rgba = new Uint8Array(width * height * 4);
    for (let i = 0; i < width * height; i += 1) rgba.set(MAGENTA, i * 4);
    const fill = (x0: number, y0: number, x1: number, y1: number, color: RgbTuple): void => {
      for (let vy = y0; vy <= y1; vy += 1) {
        for (let vx = x0; vx <= x1; vx += 1) {
          for (let y = vy * scale; y < (vy + 1) * scale; y += 1) {
            for (let x = vx * scale; x < (vx + 1) * scale; x += 1) {
              rgba.set([color[0], color[1], color[2], 255], (y * width + x) * 4);
            }
          }
        }
      }
    };
    for (let f = 0; f < 8; f += 1) {
      const r = Math.floor(f / 4);
      const c = f % 4;
      const cx = cfg.centers[c]!;
      const bottom = cfg.row_base_y[r]!;
      fill(cx - 8, bottom - 24, cx + 7, bottom - 1, colors[f % colors.length]!);
    }
    return Buffer.from(encodePng(width, height, rgba));
  };

  await withTemp('pxs-rig-pack-heroic-2x4-', async (root) => {
    const sheetPath = join(root, 'heroic_2x4.png');
    await writeFile(sheetPath, makeHeroic2x4Sheet([
      [60, 140, 220], [220, 180, 60], [60, 200, 120], [180, 100, 60],
      [90, 110, 210], [200, 150, 90], [80, 180, 160], [160, 120, 80],
    ]));
    const resolvePath = (path: string): string => join(root, path);

    for (const [profile, canonical] of [
      ['heroic_128', ['S', 'E', 'N']],
      ['heroic_128_iso8', ['S', 'SE', 'E', 'NE', 'N']],
    ] as const) {
      const specs = canonical.map((dir) => `walk:${dir}=heroic_2x4.png`);
      const actions = parseRigPackSpecs(specs, profile, resolvePath);
      const out = join(root, `${profile}.json`);
      const { summary } = await buildRigPack({ id: `${profile}_single`, profile, actions, out });
      assert.equal(summary.profile, profile);
      assert.deepEqual(summary.actions, ['walk']);
      assert.deepEqual(summary.directions, [...canonical].sort());
      const bundle = JSON.parse(await readFile(out, 'utf8')) as RigCharacterBundle;
      assertRleLayers(bundle);
      const walk = bundle.actions.walk!;
      assert.ok(walk.directions !== undefined);
      assert.deepEqual(Object.keys(walk.directions).sort(), [...canonical].sort());
      for (const dir of canonical) {
        const view: SerializedActionDirection = walk.directions[dir]!;
        assert.equal(view.strip.width, 128 * 8);
        assert.equal(view.strip.height, 128);
        assert.equal(view.sockets.length, 8);
      }
    }
  });
});

test('buildRigPack stitches heroic_256 quad-card 1x2 and dual-card 1x4 specs with 48-color outfit palettes', async () => {
  const make1x2Card = (colors: readonly [RgbTuple, RgbTuple]): Buffer => {
    const cfg = ARCH_GRID_1X2.heroic_256;
    const scale = 2;
    const width = cfg.grid[0] * scale;
    const height = cfg.grid[1] * scale;
    const rgba = new Uint8Array(width * height * 4);
    for (let i = 0; i < width * height; i += 1) rgba.set(MAGENTA, i * 4);
    for (let f = 0; f < 2; f += 1) {
      const cx = cfg.centers[f]!;
      const bottom = cfg.base_y;
      const top = bottom - 159;
      for (let vy = top; vy <= bottom; vy += 1) {
        for (let vx = cx - 24; vx <= cx + 24; vx += 1) {
          const band = Math.min(3, Math.floor(((vy - top) / 160) * 4));
          const c = colors[f]!;
          const color: Rgba4 = [Math.min(255, c[0] + band * 12), Math.min(255, c[1] + band * 8), Math.min(255, c[2] + band * 6), 255];
          for (let y = vy * scale; y < (vy + 1) * scale; y += 1) {
            for (let x = vx * scale; x < (vx + 1) * scale; x += 1) rgba.set(color, (y * width + x) * 4);
          }
        }
      }
    }
    return Buffer.from(encodePng(width, height, rgba));
  };
  const make1x4Card = (colors: readonly RgbTuple[]): Buffer => {
    const cfg = ARCH_GRID.heroic_256;
    const scale = 2;
    const width = cfg.grid[0] * scale;
    const height = cfg.grid[1] * scale;
    const rgba = new Uint8Array(width * height * 4);
    for (let i = 0; i < width * height; i += 1) rgba.set(MAGENTA, i * 4);
    for (let f = 0; f < 4; f += 1) {
      const cx = cfg.centers[f]!;
      const bottom = cfg.base_y;
      const top = bottom - 159;
      for (let vy = top; vy <= bottom; vy += 1) {
        for (let vx = cx - 24; vx <= cx + 24; vx += 1) {
          const c = colors[f]!;
          for (let y = vy * scale; y < (vy + 1) * scale; y += 1) {
            for (let x = vx * scale; x < (vx + 1) * scale; x += 1) rgba.set([c[0], c[1], c[2], 255], (y * width + x) * 4);
          }
        }
      }
    }
    return Buffer.from(encodePng(width, height, rgba));
  };

  await withTemp('pxs-rig-pack-heroic-256-', async (root) => {
    const palette8: RgbTuple[] = [
      [20, 60, 180], [40, 160, 60], [180, 120, 30], [100, 70, 190],
      [200, 170, 50], [40, 150, 180], [160, 60, 60], [70, 90, 110],
    ];
    for (let i = 0; i < 4; i += 1) {
      await writeFile(join(root, `q${i}.png`), make1x2Card([palette8[i * 2]!, palette8[i * 2 + 1]!]));
    }
    await writeFile(join(root, 'd0.png'), make1x4Card(palette8.slice(0, 4)));
    await writeFile(join(root, 'd1.png'), make1x4Card(palette8.slice(4, 8)));
    const resolvePath = (path: string): string => join(root, path);

    const qActions = parseRigPackSpecs(['S', 'E', 'N'].map((d) => `walk:${d}=q0.png,q1.png,q2.png,q3.png`), 'heroic_256', resolvePath);
    const qOut = join(root, 'h256-quad.json');
    const qRes = await buildRigPack({ id: 'h256_quad', profile: 'heroic_256', actions: qActions, outfitId: 'fine', outfitLabel: 'Fine', out: qOut });
    assert.equal(qRes.summary.profile, 'heroic_256');
    const qBundle = JSON.parse(await readFile(qOut, 'utf8')) as RigCharacterBundle;
    assertRleLayers(qBundle);
    const sView = qBundle.actions.walk!.directions!.S!;
    assert.deepEqual([sView.strip.width, sView.strip.height], [256 * 8, 256]);
    assert.ok(sView.outfits!.fine!.palette.length > 24, `expected >24 palette colors on heroic_256, got ${sView.outfits!.fine!.palette.length}`);
    assert.ok(sView.outfits!.fine!.palette.length <= 48);

    const dActions = parseRigPackSpecs(['S', 'SE', 'E', 'NE', 'N'].map((d) => `walk:${d}=d0.png,d1.png`), 'heroic_256_iso8', resolvePath);
    const dOut = join(root, 'h256-iso8-dual.json');
    const dRes = await buildRigPack({ id: 'h256_iso8_dual', profile: 'heroic_256_iso8', actions: dActions, out: dOut });
    assert.equal(dRes.summary.profile, 'heroic_256_iso8');
    const dBundle = JSON.parse(await readFile(dOut, 'utf8')) as RigCharacterBundle;
    assert.deepEqual([dBundle.actions.walk!.directions!.SE!.strip.width, dBundle.actions.walk!.directions!.SE!.strip.height], [256 * 8, 256]);

    assert.throws(() => parseRigPackSpecs(['walk:S=q0.png'], 'heroic_256', resolvePath), /single-card action spec .* unsupported/);
    assert.throws(() => parseRigPackSpecs(['walk:S=q0.png,q1.png,q2.png'], 'heroic_256', resolvePath), /malformed action spec/);
    assert.throws(() => parseRigPackSpecs(['walk:S=q0.png,q1.png', 'walk:E=q0.png,q1.png,q2.png,q3.png', 'walk:N=q0.png,q1.png'], 'heroic_256', resolvePath), /mixes 2-card and 4-card specs/);

    // Shifting card 1 (frames 2-3) vertically by 3px must trigger floatingFootAlert at the card seam.
    const cfg1x2 = ARCH_GRID_1X2.heroic_256;
    const w = cfg1x2.grid[0] * 2;
    const h = cfg1x2.grid[1] * 2;
    const shiftedRgba = new Uint8Array(w * h * 4);
    for (let i = 0; i < w * h; i += 1) shiftedRgba.set(MAGENTA, i * 4);
    for (let f = 0; f < 2; f += 1) {
      const cx = cfg1x2.centers[f]!;
      const bottom = cfg1x2.base_y - 3;
      const top = bottom - 159;
      for (let vy = top; vy <= bottom; vy += 1) {
        for (let vx = cx - 24; vx <= cx + 24; vx += 1) {
          for (let y = vy * 2; y < (vy + 1) * 2; y += 1) {
            for (let x = vx * 2; x < (vx + 1) * 2; x += 1) shiftedRgba.set([40, 160, 60, 255], (y * w + x) * 4);
          }
        }
      }
    }
    await writeFile(join(root, 'q1_shifted.png'), Buffer.from(encodePng(w, h, shiftedRgba)));
    const seamActions = parseRigPackSpecs(['S', 'E', 'N'].map((d) => `walk:${d}=q0.png,q1_shifted.png,q2.png,q3.png`), 'heroic_256', resolvePath);
    const seamRes = await buildRigPack({ id: 'h256_seam', profile: 'heroic_256', actions: seamActions, out: join(root, 'h256-seam.json') });
    assert.ok(seamRes.summary.floatingFootAlerts > 0, 'vertically shifted card 1 must raise floatingFootAlerts across the 1x2 seam');
  });
});
