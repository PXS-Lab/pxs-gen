 import assert from 'node:assert/strict';
 import { createHash } from 'node:crypto';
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

const EXPECTED_FRAME_HASHES: Record<(typeof REQUIRED_IDS)[number], readonly string[]> = {
  vfx_slash_arc: [
    'e153069ec4531bcde8840d452f4288b836d3ceb43bc25bca5acf9a24f5017d91',
    'cae9e353fd38332a96c8e4711ec95d0107edf6ebe7fc5f03e8f43ecf1ee07747',
    '7d11d98dc7c87b326afd9a82c080cea2ca13e53ea09873cebbc5ea1fa3176730',
    '1050488848934d6882168ac498cbd13a818d26cfa8b203204bea0beb5ec7a039',
  ],
  vfx_slash_after: [
    '079e6bb5e10ebc1052d692a4587857e2a3382baf5cd0e8538ec555a8d486608b',
    '6ae2c64e67662e7cb17b95d9e0a69c3d0eca31dd545c17fcb680813fba3ae14d',
    'c95b506f8f01f2c12eb80982df5c1b84f2c937bc945fc4158ac0c11ddde41fd8',
  ],
  vfx_cast_charge: [
    'e84e526727ea7e3258b75a7ae739051b77399b55f27e5373fac66900fdf57d88',
    'd32296145d84568a2c9e0220ff43858265f41632e06304a4189882f5e9c3535c',
    '88ba787edbbec7cb47a053f0f80d5c792a4444ef605eebbb6610ef2299a07d8d',
    'b39a97dae6f4fc06dac092cc30735c91ee38214e4c820d17815df0334a50722f',
    '6c23dd539d5700ebc71f9d967276e820db70477f5e432ffb8a393fb2c1eed1b2',
  ],
  vfx_cast_burst: [
    '8d88bd6f863dd7a1db7eda6df9dd70ed30c419bfeb318f452d2b5be0c7b3b709',
    'c72619b301a6879aa3a6eaf2cd809b8774ebcc14c62ee1a25e002abc096f8bdd',
    '01085a64ddd26db02ca93a11b12e38a1caaeb599df357fd87c0f55a572d3050f',
    '2ea1691ed7fac0a26be509d3267d767e968fffcbf4f19cf16fd4362e429121ba',
    '48509fd64fd7fc936fdde842cf9fba4069d68b8b32a86beda559cbb9b612fb0c',
  ],
  vfx_roll_ball: [
    '629b60f45c572eac27ca9c3ccb8d2375e99e401020780378eef1883768c43e9f',
    'a8862a400fb85f84e80567b1fb0f930a2056f561c88a1ee26fc769c00c59a211',
    '3c76458b99cd40c8a2968c95419ed3c9cc63ddb21fec9a280a14086a19075ad1',
    'e0c3b43573399e55b4f826a4939e847a1b626bacbf38f53c44c437e362d996fa',
  ],
  vfx_skid_dust: [
    '96ecf7f2bb1cab032277e3330e188eaa9aeecabb467fe72f315ad0bd24461f9d',
    '42096371db39b04ae4461aea4fa9d77fc38a4c4bf8c38327d3d0b412160706b2',
    '112d4873a118556c29288dd20722450cc90c74819c39fd436a6b306827ade7ad',
    '562b03e00f7ea87f97b5a3c9dcbe0b79639f9d11dee9b7c528d58f888e22da5d',
  ],
};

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

test('VFX frames are packed as horizontal row-major cells', async () => {
  const bank = JSON.parse(await readFile(fileURLToPath(new URL('vfx-bank.json', VFX_ROOT)), 'utf8')) as VfxBank;

  for (const id of REQUIRED_IDS) {
    const asset = bank.assets[id]!;
    const { strip } = asset;
    const decoded = decodeRigIndices(strip, strip.width * strip.height);
    const frameCount = strip.width / asset.cell;
    const actual: string[] = [];

    for (let frame = 0; frame < frameCount; frame += 1) {
      const pixels = new Uint8Array(asset.cell * asset.cell);
      for (let y = 0; y < asset.cell; y += 1) {
        const start = y * strip.width + frame * asset.cell;
        pixels.set(decoded.subarray(start, start + asset.cell), y * asset.cell);
      }
      actual.push(createHash('sha256').update(pixels).digest('hex'));
    }

    assert.deepEqual(actual, EXPECTED_FRAME_HASHES[id], `${id} row-major frame hashes`);
  }
});

test('the Viewer bank mirror exposes the same six assets as the workspace bank', async () => {
  const [workspace, viewer] = await Promise.all([
    readFile(fileURLToPath(new URL('vfx-bank.json', VFX_ROOT)), 'utf8'),
    readFile(fileURLToPath(new URL('../../viewer/assets/vfx-bank.json', import.meta.url)), 'utf8'),
  ]);
  assert.deepEqual(JSON.parse(viewer), JSON.parse(workspace));
});
