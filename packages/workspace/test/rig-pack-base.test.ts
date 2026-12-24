import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import {
  ARCH_GRID,
  ARCH_GRID_2X4,
  buildRigPack,
  canonicalStringify,
  encodePng,
  parseRigPackSpecs,
  type RigCharacterBundle,
} from '../src/index.ts';

type Rgba4 = readonly [number, number, number, number];

const MAGENTA: Rgba4 = [255, 0, 255, 255];
const SKIN_MID: Rgba4 = [224, 174, 138, 255];
const EYE_DARK: Rgba4 = [24, 24, 34, 255];
const EYE_WHITE: Rgba4 = [250, 250, 248, 255];
const COMPLETE_COLORS: Rgba4[] = Array.from({ length: 20 }, (_, i) => {
  const r = 20 + ((i * 37) % 190);
  const g = 55 + ((i * 53) % 175);
  const b = 30 + ((i * 71) % 160);
  const safeG = r > 130 && b > 120 && g < Math.min(r, b) - 20 ? Math.min(240, Math.max(r, b)) : g;
  return [r, safeG, b, 255] as const;
});

function solid(width: number, height: number, color: Rgba4): { rgba: Uint8Array } {
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i += 1) rgba.set(color, i * 4);
  return { rgba };
}

/** Paints a crisp 1x4 side_chibi_64 sheet; `colorOffset` varies the body colors between fixtures. */
function makeSideSheet(colorOffset = 0): Buffer {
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
        const color = COMPLETE_COLORS[(colorIndex + colorOffset) % COMPLETE_COLORS.length]!;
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
  return Buffer.from(encodePng(gw, gh, img.rgba));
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

function assertCompletePack(bundle: RigCharacterBundle): void {
  const layers = collectIndexedLayers(bundle);
  assert.ok(layers.length > 0, 'bundle must contain indexed layers');
  for (const layer of layers) assert.equal(layer.codec, 'rle-b64/1');
  for (const info of Object.values(bundle.outfits)) {
    assert.equal(info.composition, 'complete');
  }
  const visitForHair = (node: unknown, path: string): void => {
    if (node === null || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach((item, index) => visitForHair(item, `${path}[${index}]`));
      return;
    }
    for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
      assert.notEqual(key, 'hairLayers', `${path}.${key} must not be serialized`);
      visitForHair(child, `${path}.${key}`);
    }
  };
  visitForHair(bundle, 'bundle');
}

async function withTemp<T>(prefix: string, fn: (root: string) => Promise<T>): Promise<T> {
  const root = await mkdtemp(join(tmpdir(), prefix));
  try {
    return await fn(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

async function makeBasePack(root: string): Promise<{ bundle: RigCharacterBundle; bytes: string; sidePath: string }> {
  const sidePath = join(root, 'side.png');
  await writeFile(sidePath, makeSideSheet());
  const resolvePath = (path: string): string => join(root, path);
  const actions = parseRigPackSpecs(['idle=side.png', 'walk=side.png'], 'side_chibi_64', resolvePath);
  const out = join(root, 'base.rig.json');
  const { bundle } = await buildRigPack({
    id: 'hero',
    profile: 'side_chibi_64',
    actions,
    outfitId: 'tunic',
    outfitLabel: 'Tunic',
    out,
  });
  return { bundle, bytes: await readFile(out, 'utf8'), sidePath };
}

async function makeMultiOutfitBasePack(root: string): Promise<{ bundle: RigCharacterBundle }> {
  const { bundle: single } = await makeBasePack(root);
  await writeFile(join(root, 'shadow.png'), makeSideSheet(8));
  const resolvePath = (path: string): string => join(root, path);
  const actions = parseRigPackSpecs(['idle=shadow.png', 'walk=shadow.png'], 'side_chibi_64', resolvePath);
  const out = join(root, 'multi.rig.json');
  const { bundle } = await buildRigPack({
    base: single,
    actions,
    outfitId: 'shadow',
    outfitLabel: 'Shadow',
    out,
  });
  return { bundle };
}

test('buildRigPack --base updates an action and preserves untouched actions and outfits byte-for-byte', async () => {
  await withTemp('pxs-rig-pack-base-update-', async (root) => {
    const { bundle: base, bytes } = await makeBasePack(root);
    assert.equal(bytes, canonicalStringify(base));
    await writeFile(join(root, 'side2.png'), makeSideSheet(4));
    const resolvePath = (path: string): string => join(root, path);
    const actions = parseRigPackSpecs(['idle=side2.png'], 'side_chibi_64', resolvePath);
    const out = join(root, 'updated.rig.json');
    const { bundle, summary } = await buildRigPack({ base, actions, out });

    assert.equal(bundle.id, 'hero');
    assert.equal(bundle.profile, 'side_chibi_64');
    assert.equal(summary.id, 'hero');
    assert.equal(summary.profile, 'side_chibi_64');
    assert.deepEqual(Object.keys(bundle.actions).sort(), ['idle', 'walk']);
    assert.notEqual(canonicalStringify(bundle.actions.idle), canonicalStringify(base.actions.idle));
    assert.equal(canonicalStringify(bundle.actions.walk), canonicalStringify(base.actions.walk));
    assert.equal(canonicalStringify(bundle.actions.walk.outfits?.tunic), canonicalStringify(base.actions.walk.outfits?.tunic));
    assert.equal(canonicalStringify(bundle.outfits), canonicalStringify(base.outfits));
    assert.equal(bundle.defaultOutfit, 'tunic');
    assertCompletePack(bundle);
    assert.equal(await readFile(out, 'utf8'), canonicalStringify(bundle));
  });
});

test('buildRigPack --base adds a new action and a complete outfit covering every bundle action', async () => {
  await withTemp('pxs-rig-pack-base-outfit-', async (root) => {
    const { bundle: base } = await makeBasePack(root);
    await writeFile(join(root, 'shadow.png'), makeSideSheet(8));
    const resolvePath = (path: string): string => join(root, path);
    const actions = parseRigPackSpecs(
      ['idle=shadow.png', 'walk=shadow.png', 'run=shadow.png'],
      'side_chibi_64',
      resolvePath,
    );
    const out = join(root, 'shadowed.rig.json');
    const { bundle } = await buildRigPack({
      base,
      actions,
      outfitId: 'shadow',
      outfitLabel: 'Shadow',
      out,
    });

    assert.deepEqual(Object.keys(bundle.actions).sort(), ['idle', 'run', 'walk']);
    assert.equal(canonicalStringify(bundle.outfits.tunic), canonicalStringify(base.outfits.tunic));
    assert.deepEqual(bundle.outfits.shadow, { id: 'shadow', label: 'Shadow', composition: 'complete' });
    for (const actionId of ['idle', 'walk', 'run']) {
      assert.ok(bundle.actions[actionId]!.outfits?.shadow !== undefined, `${actionId} must include the shadow outfit`);
    }
    assert.equal(
      canonicalStringify(bundle.actions.idle!.outfits?.tunic),
      canonicalStringify(base.actions.idle!.outfits?.tunic),
    );
    assert.equal(
      canonicalStringify(bundle.actions.walk!.outfits?.tunic),
      canonicalStringify(base.actions.walk!.outfits?.tunic),
    );
    assert.deepEqual(Object.keys(bundle.actions.run!.outfits ?? {}).sort(), ['shadow']);
    assert.equal(bundle.defaultOutfit, 'tunic');
    assertCompletePack(bundle);
    assert.equal(await readFile(out, 'utf8'), canonicalStringify(bundle));
  });
});

test('buildRigPack --base refuses a new outfit when base actions have no supplied art', async () => {
  await withTemp('pxs-rig-pack-base-outfit-missing-', async (root) => {
    const { bundle: base } = await makeBasePack(root);
    const resolvePath = (path: string): string => join(root, path);
    const out = join(root, 'incomplete.rig.json');
    await assert.rejects(
      () => buildRigPack({
        base,
        actions: parseRigPackSpecs(['run=side.png'], 'side_chibi_64', resolvePath),
        outfitId: 'shadow',
        outfitLabel: 'Shadow',
        out,
      }),
      /cannot add complete outfit "shadow": no art supplied for bundle action\(s\) idle, walk/,
    );
    await assert.rejects(() => readFile(out, 'utf8'));
  });
});

test('buildRigPack --base multi-outfit action updates only re-skin the target outfit', async () => {
  await withTemp('pxs-rig-pack-base-multi-', async (root) => {
    const { bundle: base } = await makeMultiOutfitBasePack(root);
    await writeFile(join(root, 'side2.png'), makeSideSheet(4));
    const resolvePath = (path: string): string => join(root, path);

    const { bundle } = await buildRigPack({
      base,
      actions: parseRigPackSpecs(['idle=side2.png'], 'side_chibi_64', resolvePath),
      outfitId: 'tunic',
      out: join(root, 'multi-update.rig.json'),
    });
    assert.equal(
      canonicalStringify(bundle.actions.idle!.outfits?.shadow),
      canonicalStringify(base.actions.idle!.outfits?.shadow),
    );
    assert.notEqual(
      canonicalStringify(bundle.actions.idle!.outfits?.tunic),
      canonicalStringify(base.actions.idle!.outfits?.tunic),
    );
    assert.equal(canonicalStringify(bundle.actions.walk), canonicalStringify(base.actions.walk));
    assert.equal(canonicalStringify(bundle.outfits), canonicalStringify(base.outfits));
    assertCompletePack(bundle);

    const { bundle: added } = await buildRigPack({
      base,
      actions: parseRigPackSpecs(['run=side2.png'], 'side_chibi_64', resolvePath),
      outfitId: 'tunic',
      out: join(root, 'multi-add.rig.json'),
    });
    assert.deepEqual(Object.keys(added.actions.run!.outfits ?? {}).sort(), ['tunic']);
    assert.equal(canonicalStringify(added.actions.idle), canonicalStringify(base.actions.idle));
    assert.equal(canonicalStringify(added.outfits), canonicalStringify(base.outfits));

    await assert.rejects(
      () => buildRigPack({
        base,
        actions: parseRigPackSpecs(['idle=side2.png'], 'side_chibi_64', resolvePath),
        out: join(root, 'ambiguous.rig.json'),
      }),
      /base bundle has multiple outfits \(shadow, tunic\); pass --outfit-id to select the target outfit/,
    );
  });
});

test('buildRigPack --base rejects profile or cell mismatches and incomplete base bundles', async () => {
  await withTemp('pxs-rig-pack-base-reject-', async (root) => {
    const { bundle: base } = await makeBasePack(root);
    await writeFile(join(root, 'studio.png'), makeStudioSheet());
    const resolvePath = (path: string): string => join(root, path);
    const studioActions = parseRigPackSpecs(
      ['walk:S=studio.png', 'walk:E=studio.png', 'walk:N=studio.png'],
      'studio_64',
      resolvePath,
    );
    const sideActions = parseRigPackSpecs(['idle=side.png'], 'side_chibi_64', resolvePath);
    const out = join(root, 'rejected.rig.json');

    await assert.rejects(
      () => buildRigPack({ base, profile: 'studio_64', actions: studioActions, out }),
      /base profile "side_chibi_64" does not match profile "studio_64"/,
    );
    await assert.rejects(
      () => buildRigPack({ base: { ...base, cell: 32 }, actions: sideActions, out }),
      /base cell 32 does not match profile side_chibi_64 cell 64/,
    );
    const withHair = structuredClone(base) as unknown as { actions: Record<string, Record<string, unknown>> };
    withHair.actions.idle!.hairLayers = { frames: [] };
    await assert.rejects(
      () => buildRigPack({ base: withHair as unknown as RigCharacterBundle, actions: sideActions, out }),
      /contains hairLayers; rig pack --base requires zero hairLayers/,
    );
    const layered = structuredClone(base);
    layered.outfits.tunic = { ...layered.outfits.tunic!, composition: 'layered' };
    await assert.rejects(
      () => buildRigPack({ base: layered, actions: sideActions, out }),
      /base outfit "tunic" must have composition "complete"/,
    );
  });
});

test('buildRigPack rejects reserved prototype keys as outfit ids', async () => {
  await withTemp('pxs-rig-pack-reserved-outfit-', async (root) => {
    const { bundle: base } = await makeBasePack(root);
    const actions = parseRigPackSpecs(['idle=side.png'], 'side_chibi_64', (path) => join(root, path));
    const out = join(root, 'reserved.rig.json');
    for (const outfitId of ['__proto__', 'constructor', 'prototype']) {
      await assert.rejects(
        () => buildRigPack({ id: 'reserved_outfit', profile: 'side_chibi_64', actions, outfitId, out }),
        new RegExp(`rig pack: outfit id "${outfitId}" is reserved`),
      );
    }
    await assert.rejects(() => readFile(out));

    const poisonedOutfits = JSON.parse(`{"__proto__":${JSON.stringify(base.outfits.tunic)}}`) as RigCharacterBundle['outfits'];
    await assert.rejects(
      () => buildRigPack({ base: { ...base, outfits: poisonedOutfits }, actions, out }),
      /base bundle outfit "__proto__" uses a reserved outfit id/,
    );
  });
});
