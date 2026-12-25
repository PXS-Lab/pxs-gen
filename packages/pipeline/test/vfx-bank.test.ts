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
  'vfx_arrow_shot',
  'vfx_dual_cross',
  'vfx_exhaust_sweat',
  'vfx_heavy_smash',
  'vfx_lance_thrust',
  'vfx_punch_burst',
  'vfx_sprint_legs',
  'vfx_sprint_wind',
  'vfx_torch_flame_stk',
  'vfx_silver_rapier_thrust',
  'vfx_silver_scythe_cleave',
  'vfx_silver_whip_arc',
  'vfx_silver_reabsorb',
] as const;

interface VfxAsset {
  schemaVersion: string;
  id: string;
  label: string;
  kind?: string;
  tags?: readonly string[];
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
  vfx_arrow_shot: [
    'b281828c6c6eb5bf3db9584806ae92a05401d4a34059356d4db18c97a21771b0',
    '4d252654f291db7fc5ccd098330f397639523a957eda3dedf558dfcdfc47fde2',
    'a7140053b0cf265cd824590cfa9d65033bbe5840ee2c2489350a3dd60f3db115',
    'e638f2a6275b47ad4a267566c937558bda92fc9ba0bc0b3076560804acfc866a',
  ],
  vfx_dual_cross: [
    '60b9b960be3fcef91f6c315b51eaa45991e0dbdf1cbbe680e3f825e375c5a401',
    'e81a2fe3e40900f2adb80ffc98afa9fca07f2203a0ca8efc63870a361b8ec141',
    '9f5f66851b2710306c794f52049a14c7ee4bd3112e495cf4226703fc86adf8a6',
    '29dee1100d1c23c851f1e4d12dd3b7d0a54587cd571e2a9b3f24504e52ddaf23',
  ],
  vfx_exhaust_sweat: [
    'adc0e0d73c233d07b62f21c6a9c9d7ea42e5c31f4ae7a3b276add02f885c4606',
    'a264c8ca846e881b68a84f2d7215a94f103d49b67e18f5f3edb966c0e2bc2704',
    'bfc362bc3c4433813b8a6cc55ba5dff62377a2f3aa13c8a40d3a9764da2cf0cd',
    '4278ac2bb1eac33297fc63841bea2637c0798e5ef01aaa3c1336614ff58bfca1',
  ],
  vfx_heavy_smash: [
    'a6a161344d5f47d89b34dd7f3bce7e441e015eb79fd5941e37f08fd1d6ef2eaa',
    'e6f0202c27b5ef63ef278bf4413052c52645339368c7d6bc75e19cd7a949bbd9',
    'f353ac68f803c1403fd540ef8ece514fa1fa4cd849307a6c290f08af77aba49b',
    'f2e394b32ae31e197f6d124befd56ae18f53f0d59d0eb5dbedb1bb359ccf94d3',
  ],
  vfx_lance_thrust: [
    '31b44479c8458204caa94e031fc5f820cc807d10b655351b6f20324c6ef5bd36',
    '375e8d97a45a6a126fbcd87ff761f6335f6c3519976af1445161dba4a31baca3',
    'b3d7268e67c41606c52aaf8e134a438f35561f9c38727bafa19edf546c0bb258',
    'f95d0485ca74274f9a36f4f71105581f77d9da982d26cb28a9a18ac0243bb0a2',
  ],
  vfx_punch_burst: [
    'ac6a7ebe62f2c6542a77a7306407a600753dd487c6a8485ead2f0d1fba5d4180',
    'c0979644a4dfb86552399f6f8459be6b85ff8850359cab70b76e9142d930b7f5',
    'aab3b9e25d3e897b95efb971c85bc9751de56cb43500387758f9023c84f1bb5d',
    'c2d3aaa523ed1e2f5c7f42e5c45bccfaf7408143be92c6fa3a86f5cb0cc654e8',
  ],
  vfx_sprint_legs: [
    '1c336d6282f0cd61474666c8c59a774f2324c05824e5faec76373c583f866419',
    'e660271ae3f5db15bda5d14852f3cf3d6eae91c128f950e6f9c374b9824c116b',
    '0de931767adc1df207f7755678cd80ff9e253301efeaa2ceafad7d4265126495',
    '77c937d654183d03692631463ee034083ae90d4bb718637041d3addc33e085a6',
  ],
  vfx_sprint_wind: [
    '3e3faef5152b3520d0ba47d3d305c6469118c156902a352b61c0d93f274f50e2',
    '18a931ce4cb6324d5677aafd43bf3d3068fabd73f21cd3970d1267678a2ce126',
    'd061c5f580afb3687e8e7c8e67674c66867c6cab3f23950cd4b7aaa5261dda81',
    '2d090b001edcf3c4b36dc7d816b23d9c89db8daf144a59f390f4c72cfeaf64c8',
  ],
  vfx_torch_flame_stk: [
    '32c72a7fc903b929c1bf555fc2fca794431ba3ed6d01bb89e1342e5390f449ab',
    '4853eaf851e580bb3c8f8fa769a7afbfa41ecdd65011c0f077f52eb28b9824fe',
    '98d18c27edc6ae69ce9c44a3995aaf33fb1ccb5035bb744de2b8f80a8c549bb5',
    '14c0f3e0cd64f659410853aa921e86c47f641c7725eb72b346cba1bb76c088b6',
    'fd01d547dbb719ea2f02d2a17d3423ca322621c23ff9d1d0f6b79d3d17cf8dc8',
  ],
  vfx_silver_rapier_thrust: [
    '5fadc48d2bc7b8aea24c11796eac8202e0954b92ae6b3e3d9b9fced693db0a43',
    'd780182389e252feb61832876cb78ba0966fb697b0a2ac8eb503e378eee1d444',
    '164f6aeed3cd4257fd6d9dcafef607a28ccae0b4640c62305bcf964c396f9868',
    'bbaaea841bb32b37a3fd335af8278ee8ddc733f3fba20d93ad73ec7331f49f78',
  ],
  vfx_silver_scythe_cleave: [
    'aebb299ca1f8a948013b75b845a29764ea8f28406cb53f602f0cf915cf22140c',
    '5e96222b58f5ea41447fb9160fe160d70fb28d8a4dc27e975a6d986f6e02a440',
    '5d4ed93f67e087a6a5d954bf01909f389384c660156e7eafacd65d2efe68e2c4',
    '07df47b55ee7666421bef237e61d6b9bba1a135082d558f437bb769c21463d5d',
  ],
  vfx_silver_whip_arc: [
    '13616d7491168b655fce19fc368a27255befdff5dfbeef9857853c83a2aa7c2a',
    'dadda4b2fd572c9d43793aa5f94061c79d645641fc826dd5a8b9517ccc1a7210',
    'ab4dd6749c9fca27c9b0c60a8c96711ea5f9ffd0bbb5adf1aef972ab9b03c534',
    '2d8007902ff94f8e71f12bf30fec2c3f2231eca3af4923bbd63a07ad60a577b9',
  ],
  vfx_silver_reabsorb: [
    '84d0c37a937f561b2a7386deab0c7b256d01fb76b25cc095487a612090b4489f',
    '4ba7c64ca37d1d218ffffbc77fc5a7ca607b6a07f5edcee418198ccdbadf4ccb',
    'b3a298a01f23670f3c06cc6f95dc63a108104610c473254bd19548cf13c1063a',
    '019d874842a63ca4a8f75c61cac818b195603390420cfa44c9ddb26db36b7115',
  ],
};

test('the 19 VFX assets decode with valid geometry, timing and semantic groups', async () => {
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
    assert.ok(!asset.label.toLowerCase().includes('mercury'), `${id} label avoids mercury`);
    if (id.startsWith('vfx_silver_')) {
      assert.ok(asset.label.includes('Silver'), `${id} silver label`);
    }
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
  const torch = bank.assets.vfx_torch_flame_stk!;
  assert.equal(torch.kind, 'sticker-prop-flame');
  assert.ok(torch.tags, 'torch tags present');
  assert.ok(torch.tags.includes('sticker') && torch.tags.includes('prop-flame'), 'torch sticker/prop-flame tags');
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

test('canonical pipeline vfx-bank.json is valid and exposes 19 assets', async () => {
  const bank = JSON.parse(await readFile(fileURLToPath(new URL('vfx-bank.json', VFX_ROOT)), 'utf8')) as {
    schemaVersion: string;
    assets: Record<string, unknown>;
  };
  assert.equal(bank.schemaVersion, 'vfx-bank/1');
  assert.equal(Object.keys(bank.assets).length, 19);
});
