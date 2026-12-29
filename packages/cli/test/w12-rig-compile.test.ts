import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import type { RigCharacterBundle } from '@pxs-gen/runtime';
import { ARCH_GRID_2X4, encodePng } from '@pxs-gen/pipeline';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const CLI_BIN = join(REPO_ROOT, 'packages/cli/src/bin.ts');

function runCli(args: readonly string[]): { status: number | null; stdout: string; stderr: string } {
  const res = spawnSync(process.execPath, [CLI_BIN, ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  return { status: res.status, stdout: res.stdout, stderr: res.stderr };
}

function make2x4StudioSheet(topY: number, color: readonly [number, number, number, number]): Buffer {
  const cfg = ARCH_GRID_2X4.studio_64;
  const [gw, gh] = cfg.grid;
  const rgba = new Uint8Array(gw * gh * 4);
  for (let i = 0; i < gw * gh; i += 1) {
    rgba.set([255, 0, 255, 255], i * 4);
  }
  for (let f = 0; f < 8; f += 1) {
    const row = Math.floor(f / 4);
    const col = f % 4;
    const cellLeft = cfg.centers[col]! - Math.floor(cfg.cell / 2);
    const footOffsetY = cfg.row_base_y[row]! - cfg.foot_y;
    for (let cy = topY; cy < 58; cy += 1) {
      for (let cx = 22; cx < 42; cx += 1) {
        const gx = cellLeft + cx;
        const gy = footOffsetY + cy;
        if (gx < 0 || gx >= gw || gy < 0 || gy >= gh) continue;
        rgba.set(color, (gy * gw + gx) * 4);
      }
    }
  }
  return Buffer.from(encodePng(gw, gh, rgba));
}

function withTempDir(fn: (dir: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), 'pxs-w12-cli-'));
  try {
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('rig compile forwards omitHairLayers, baseComposition, socketReferenceOutfitId, and outfit composition/paletteColors', () => {
  withTempDir((dir) => {
    writeFileSync(join(dir, 'base.png'), make2x4StudioSheet(16, [220, 170, 130, 255]));
    writeFileSync(join(dir, 'skin_a.png'), make2x4StudioSheet(12, [40, 80, 210, 255]));
    writeFileSync(join(dir, 'skin_b.png'), make2x4StudioSheet(8, [210, 40, 50, 255]));

    const configPath = join(dir, 'rig.config.json');
    const outPath = join(dir, 'rig.json');
    writeFileSync(configPath, JSON.stringify({
      id: 'w12_cli_complete',
      profile: 'studio_64',
      omitHairLayers: true,
      baseComposition: 'complete',
      socketReferenceOutfitId: 'skin_b',
      actions: [{
        id: 'walk',
        directions: {
          S: { baseRawPath: 'base.png' },
          E: { baseRawPath: 'base.png' },
          N: { baseRawPath: 'base.png' },
        },
      }],
      outfits: [
        {
          id: 'skin_a',
          label: 'Skin A',
          composition: 'complete',
          paletteColors: 20,
          directionRawPaths: { walk: { S: 'skin_a.png', E: 'skin_a.png', N: 'skin_a.png' } },
        },
        {
          id: 'skin_b',
          label: 'Skin B',
          composition: 'complete',
          paletteColors: 12,
          directionRawPaths: { walk: { S: 'skin_b.png', E: 'skin_b.png', N: 'skin_b.png' } },
        },
      ],
      gear: [],
    }));

    const res = runCli(['rig', 'compile', '--config', configPath, '--out', outPath]);
    assert.equal(res.status, 0, `expected exit 0, got ${res.status}: ${res.stderr}`);

    const bundle = JSON.parse(readFileSync(outPath, 'utf8')) as RigCharacterBundle;
    assert.equal(bundle.outfits.skin_a?.composition, 'complete');
    assert.equal(bundle.outfits.skin_b?.composition, 'complete');

    const viewS = bundle.actions.walk!.directions!.S!;
    assert.equal('hairLayers' in viewS, false, 'compiled bundle omits hairLayers key');
    assert.equal(viewS.strip.codec, 'rle-b64/1');
    assert.equal(viewS.outfits!.skin_a!.frames[0]!.codec, 'rle-b64/1');
    // skin_b has head top at y=8 (vs skin_a at y=12 and base at y=16), proving socketReferenceOutfitId was forwarded.
    assert.equal(viewS.sockets[0]!.sockets.head_top!.y, 8);

    const pxsrigOutPath = join(dir, 'rig.pxsrig');
    const pxsrigRes = runCli(['rig', 'compile', '--config', configPath, '--out', pxsrigOutPath]);
    assert.equal(pxsrigRes.status, 0, `expected exit 0, got ${pxsrigRes.status}: ${pxsrigRes.stderr}`);
    assert.deepEqual(JSON.parse(readFileSync(pxsrigOutPath, 'utf8')), bundle, '.pxsrig output matches .json output');
  });
});

test('rig compile rejects invalid omitHairLayers, baseComposition, and socketReferenceOutfitId values', () => {
  withTempDir((dir) => {
    const outPath = join(dir, 'out.json');
    const cases: Array<{ name: string; extra: Record<string, unknown>; expected: RegExp }> = [
      { name: 'non-boolean omitHairLayers', extra: { omitHairLayers: 'yes' }, expected: /omitHairLayers/ },
      { name: 'invalid baseComposition', extra: { baseComposition: 'hybrid' }, expected: /baseComposition/ },
      { name: 'empty socketReferenceOutfitId', extra: { socketReferenceOutfitId: '' }, expected: /socketReferenceOutfitId/ },
      { name: 'non-string socketReferenceOutfitId', extra: { socketReferenceOutfitId: 42 }, expected: /socketReferenceOutfitId/ },
      { name: 'non-object outfit entry', extra: { outfits: ['bad'] }, expected: /outfits\[0\]/ },
      { name: 'invalid outfit composition', extra: { outfits: [{ id: 'a', label: 'A', composition: 'hybrid' }] }, expected: /outfits\[0\]\.composition/ },
      { name: 'string outfit paletteColors', extra: { outfits: [{ id: 'a', label: 'A', paletteColors: '20' }] }, expected: /outfits\[0\]\.paletteColors/ },
      { name: 'non-integer outfit paletteColors', extra: { outfits: [{ id: 'a', label: 'A', paletteColors: 12.5 }] }, expected: /outfits\[0\]\.paletteColors/ },
      { name: 'null outfit paletteColors', extra: { outfits: [{ id: 'a', label: 'A', paletteColors: null }] }, expected: /outfits\[0\]\.paletteColors/ },
      { name: 'too-small outfit paletteColors', extra: { outfits: [{ id: 'a', label: 'A', paletteColors: 4 }] }, expected: /outfits\[0\]\.paletteColors/ },
      { name: 'too-large outfit paletteColors', extra: { outfits: [{ id: 'a', label: 'A', paletteColors: 30 }] }, expected: /outfits\[0\]\.paletteColors/ },
    ];

    for (const tc of cases) {
      const cfgPath = join(dir, `${tc.name.replace(/\s+/g, '_')}.json`);
      writeFileSync(cfgPath, JSON.stringify({
        id: 'bad_cfg',
        profile: 'studio_64',
        actions: [],
        gear: [],
        ...tc.extra,
      }));
      const res = runCli(['rig', 'compile', '--config', cfgPath, '--out', outPath]);
      assert.notEqual(res.status, 0, `${tc.name} should fail`);
      assert.match(res.stderr + res.stdout, tc.expected, `${tc.name} error message should mention field`);
    }

    // heroic_256 accepts paletteColors up to 48 and rejects 49
    const cfg49 = join(dir, 'heroic_256_49.json');
    writeFileSync(cfg49, JSON.stringify({
      id: 'bad_256',
      profile: 'heroic_256',
      actions: [],
      outfits: [{ id: 'a', label: 'A', paletteColors: 49 }],
      gear: [],
    }));
    const res49 = runCli(['rig', 'compile', '--config', cfg49, '--out', outPath]);
    assert.notEqual(res49.status, 0);
    assert.match(res49.stderr + res49.stdout, /between 8 and 48/);
  });
});
