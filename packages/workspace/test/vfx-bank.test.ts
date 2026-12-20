import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { decodeRigIndices } from '@pxs-gen/runtime';

const REQUIRED_IDS = [
  'vfx_slash_arc',
  'vfx_slash_after',
  'vfx_cast_charge',
  'vfx_cast_burst',
  'vfx_roll_ball',
  'vfx_skid_dust',
] as const;

interface VfxAsset {
  schemaVersion: string;
  id: string;
  label: string;
  frameDurationMs: number;
  loop: boolean;
  cell: number;
  strip: {
    width: number;
    height: number;
    transparentIndex: number;
    palette: readonly unknown[];
    indices: string;
    codec: 'rle-b64/1';
    groups: readonly string[];
    luts: Record<string, readonly unknown[]>;
  };
}

interface VfxBank {
  schemaVersion: string;
  assets: Record<string, VfxAsset>;
}

const VFX_ROOT = new URL('../vfx/', import.meta.url);

test('the six VFX assets decode with valid geometry, timing and semantic groups', async () => {
  const bank = JSON.parse(await readFile(fileURLToPath(new URL('vfx-bank.json', VFX_ROOT)), 'utf8')) as VfxBank;
  assert.equal(bank.schemaVersion, 'vfx-bank/1');
  assert.deepEqual(Object.keys(bank.assets).sort(), [...REQUIRED_IDS].sort());

  for (const id of REQUIRED_IDS) {
    const asset = bank.assets[id]!;
    const standalone = JSON.parse(
      await readFile(fileURLToPath(new URL(`${id}.json`, VFX_ROOT)), 'utf8'),
    ) as VfxAsset;
    assert.deepEqual(standalone, asset, `${id} standalone asset matches its bank entry`);
    assert.equal(asset.schemaVersion, 'vfx-asset/1', id);
    assert.equal(asset.id, id);
    assert.ok(asset.label.length > 0, `${id} label`);
    assert.ok(Number.isFinite(asset.frameDurationMs) && asset.frameDurationMs > 0, `${id} frame duration`);
    assert.equal(typeof asset.loop, 'boolean', `${id} loop flag`);
    assert.ok(Number.isInteger(asset.cell) && asset.cell > 0, `${id} cell`);

    const { strip } = asset;
    assert.equal(strip.codec, 'rle-b64/1', id);
    assert.equal(strip.height, asset.cell, `${id} strip height`);
    assert.ok(Number.isInteger(strip.width) && strip.width > 0, `${id} strip width`);
    assert.ok(strip.width % asset.cell === 0, `${id} whole frames`);
    assert.ok(strip.transparentIndex >= 0 && strip.transparentIndex < strip.palette.length, `${id} transparent index`);
    assert.equal(strip.groups.length, strip.palette.length, `${id} palette groups`);

    const decoded = decodeRigIndices(strip, strip.width * strip.height);
    assert.ok(decoded.some((index) => index !== strip.transparentIndex), `${id} has visible pixels`);
    assert.ok(decoded.every((index) => index < strip.palette.length), `${id} palette bounds`);
    for (const group of ['glow', 'core', 'accent']) {
      assert.ok(strip.groups.includes(group), `${id} declares ${group}`);
    }
    for (const [preset, lut] of Object.entries(strip.luts)) {
      assert.equal(lut.length, strip.palette.length, `${id} ${preset} LUT size`);
    }
  }
});

test('the Viewer bank mirror exposes the same six assets as the workspace bank', async () => {
  const [workspace, viewer] = await Promise.all([
    readFile(fileURLToPath(new URL('vfx-bank.json', VFX_ROOT)), 'utf8'),
    readFile(fileURLToPath(new URL('../../viewer/assets/vfx-bank.json', import.meta.url)), 'utf8'),
  ]);
  assert.deepEqual(JSON.parse(viewer), JSON.parse(workspace));
});
