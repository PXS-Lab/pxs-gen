import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import type { TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  canonicalStringify,
  emitAction,
  FACE_BUDGET,
  getRigProfile,
  PROFILE_ARCHETYPE,
  QUAD_PET_SPECIES,
  RIG_PROFILES,
  SIDE_CHIBI_64_ACTION_PRESETS,
  listRefProfiles,
  synthesizeRef1,
  synthesizeRefAction,
  type ActionSpec,
  type BuiltPrompt,
  type RefProfileCatalog,
} from '../src/index.ts';
import { decodePng } from '../src/png.ts';
import type { ArchetypeId } from '../src/ref-card.ts';

const REPO_ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const MANNEQUINS_DIR = join(REPO_ROOT, 'packages/pipeline/mannequins');
const ACTION_DIR = join(REPO_ROOT, 'packages/pipeline/actions/side_chibi_64');

const PROFILE_IDS = [
  'side_chibi_64',
  'cozy_48',
  'cozy_48_iso8',
  'studio_64',
  'studio_64_iso8',
  'chibi_32',
  'chibi_32_iso8',
  'heroic_128',
  'heroic_128_iso8',
  'heroic_256',
  'heroic_256_iso8',
  'quad_pet_64',
] as const;

const PRESET_IDS = [
  'idle', 'walk', 'run', 'walk_exhausted', 'skid', 'jump', 'fall', 'roll',
  'guard', 'parry_recoil', 'hit', 'death', 'attack_unarmed', 'cast', 'attack',
] as const;

const SIMPLE_ACTIONS = ['idle', 'walk', 'run'] as const;
const HEROIC_PROFILE: Readonly<Record<string, true>> = { heroic_128: true, heroic_128_iso8: true };
const HEROIC_256_PROFILE_SET: Readonly<Record<string, true>> = { heroic_256: true, heroic_256_iso8: true };

async function withTemp<T>(t: TestContext, prefix: string, fn: (root: string) => Promise<T>): Promise<T> {
  const root = await mkdtemp(join(tmpdir(), prefix));
  t.after(async () => {
    await rm(root, { recursive: true, force: true });
  });
  return fn(root);
}

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, 'utf8')) as T;
}

function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Reads PNG IHDR width/height without inflating the pixel payload. */
function pngDimensions(bytes: Uint8Array): { width: number; height: number } {
  const view = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  assert.equal(view.toString('ascii', 12, 16), 'IHDR');
  return { width: view.readUInt32BE(16), height: view.readUInt32BE(20) };
}

async function listFilesRecursive(dir: string, base = dir): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await listFilesRecursive(full, base));
    else files.push(full.slice(base.length + 1));
  }
  return files.sort();
}

function archetypeFor(profileId: string): ArchetypeId {
  const profile = getRigProfile(profileId);
  return (PROFILE_ARCHETYPE[profile.id] ?? profile.id) as ArchetypeId;
}

function assertDualPrompts(prompts: BuiltPrompt[], kind: BuiltPrompt['kind'], archetype: ArchetypeId, needle: string): void {
  assert.equal(prompts.length, 2);
  assert.deepEqual(prompts.map((prompt) => prompt.channel), ['A', 'B']);
  for (const prompt of prompts) {
    assert.equal(prompt.kind, kind);
    assert.ok(prompt.title.includes(archetype), `${prompt.title} must name ${archetype}`);
    assert.ok(prompt.prompt.includes(needle), 'prompt must include expected contract text');
  }
  assert.ok(prompts[0]!.prompt.includes('Mode A'), 'channel A prompt');
  assert.ok(prompts[1]!.prompt.includes('MODE B MANUAL DROP'), 'channel B prompt');
}

test('listRefProfiles exposes all 12 profiles, preset actions, and 4 quad species', () => {
  const catalog = listRefProfiles() as RefProfileCatalog;
  assert.deepEqual(catalog.profiles, [...PROFILE_IDS]);
  assert.deepEqual(Object.keys(RIG_PROFILES), [...PROFILE_IDS]);
  assert.deepEqual(Object.keys(catalog.actions), [...PROFILE_IDS]);
  for (const profile of PROFILE_IDS) {
    if (profile === 'side_chibi_64') assert.deepEqual(catalog.actions[profile], [...PRESET_IDS]);
    else assert.deepEqual(catalog.actions[profile], [...SIMPLE_ACTIONS]);
  }
  assert.deepEqual(catalog.species, ['cat_chibi', 'dog_shiba', 'fox_spirit', 'teacup_piggy']);
  assert.deepEqual([...QUAD_PET_SPECIES], catalog.species);
});

test('side_chibi_64 presets cover 15 Wave 12 actions and emit deterministically', async () => {
  assert.deepEqual(Object.keys(SIDE_CHIBI_64_ACTION_PRESETS), [...PRESET_IDS]);
  const profile = getRigProfile('side_chibi_64');
  for (const id of PRESET_IDS) {
    const preset = SIDE_CHIBI_64_ACTION_PRESETS[id]!;
    assert.equal(preset.schemaVersion, 'pxs-action/1', id);
    assert.equal(preset.id, id, id);
    assert.equal(preset.profile, 'side_chibi_64', id);
    assert.equal(preset.direction, 'R', id);
    assert.equal(preset.frames.length, 4, id);
    assert.equal(preset.weaponSocket, id === 'attack' ? 'hand_R' : 'weapon_float', `${id}.weaponSocket`);

    const shipped = await readJson<ActionSpec>(join(ACTION_DIR, `${id}.json`));
    assert.deepEqual(preset, shipped, `${id} must mirror shipped keyframes/taxonomy`);

    const first = emitAction({ action: preset, profile });
    const second = emitAction({ action: preset, profile });
    assert.equal(first.profile, 'side_chibi_64', id);
    assert.equal(first.actionId, id, id);
    assert.equal(first.sockets.frames.length, 4, `${id} sockets`);
    assert.equal(first.partMask.ids.length, first.partMask.width * first.partMask.height, `${id} mask`);
    assert.equal(sha256(first.card.png), sha256(second.card.png), `${id} deterministic card`);
  }
});

test('side_chibi_64 ref action matches the emitAction contract for R and L', async (t) => {
  await withTemp(t, 'pxs-ref-side-', async (root) => {
    const profile = getRigProfile('side_chibi_64');
    for (const [actionId, direction] of [['walk', 'R'], ['attack_unarmed', 'L']] as const) {
      const out = join(root, `${actionId}-${direction}`);
      const result = await synthesizeRefAction('side_chibi_64', actionId, direction, undefined, out);
      assert.deepEqual(result.files, ['ref2.png', 'partIdMask.png', 'sockets.json', 'prompts.json']);
      assert.deepEqual((await readdir(out)).sort(), ['partIdMask.png', 'prompts.json', 'ref2.png', 'sockets.json']);

      const expected = emitAction({ action: SIDE_CHIBI_64_ACTION_PRESETS[actionId]!, profile });
      assert.deepEqual(await readFile(join(out, 'ref2.png')), Buffer.from(expected.card.png));
      assert.deepEqual(await readFile(join(out, 'partIdMask.png')), Buffer.from(expected.partMask.png));
      assert.equal(await readFile(join(out, 'sockets.json'), 'utf8'), canonicalStringify(expected.sockets));

      const prompts = await readJson<BuiltPrompt[]>(join(out, 'prompts.json'));
      assertDualPrompts(prompts, 'action', 'side_chibi_64', `Camera & Facing: ${direction}`);
      assert.equal(prompts[0]!.settings.aspectRatio, '16:9');
    }
  });
});

test('all 12 profiles synthesize idle/walk/run cards deterministically from bundled strips', async (t) => {
  await withTemp(t, 'pxs-ref-all-profiles-', async (root) => {
    for (const profileId of PROFILE_IDS) {
      const profile = getRigProfile(profileId);
      const direction = profile.directions.canonical[0]!;
      const archetype = archetypeFor(profileId);
      for (const actionId of SIMPLE_ACTIONS) {
        const out = join(root, profileId, actionId);
        const result = await synthesizeRefAction(profileId, actionId, direction, undefined, out);
        const prompts = await readJson<BuiltPrompt[]>(join(out, 'prompts.json'));
        assertDualPrompts(prompts, 'action', archetype, `Camera & Facing: ${direction}`);

        if (profileId === 'side_chibi_64') {
          assert.deepEqual(result.files, ['ref2.png', 'partIdMask.png', 'sockets.json', 'prompts.json']);
          assert.deepEqual((await readdir(out)).sort(), ['partIdMask.png', 'prompts.json', 'ref2.png', 'sockets.json']);
          const expected = emitAction({ action: SIDE_CHIBI_64_ACTION_PRESETS[actionId]!, profile });
          assert.deepEqual(await readFile(join(out, 'ref2.png')), Buffer.from(expected.card.png));
          assert.equal(prompts[0]!.settings.aspectRatio, '16:9');
          continue;
        }

        if (HEROIC_256_PROFILE_SET[profileId]) {
          assert.deepEqual(result.files, ['ref2_h0.png', 'ref2_h1.png', 'ref2_h2.png', 'ref2_h3.png', 'prompts.json']);
          assert.deepEqual((await readdir(out)).sort(), ['prompts.json', 'ref2_h0.png', 'ref2_h1.png', 'ref2_h2.png', 'ref2_h3.png']);
          const grid = FACE_BUDGET.heroic_256.grid1x2!;
          const hashes = new Set<string>();
          for (let i = 0; i < 4; i += 1) {
            const bytes = await readFile(join(out, `ref2_h${i}.png`));
            assert.deepEqual(pngDimensions(bytes), { width: grid[0] * 10, height: grid[1] * 10 });
            hashes.add(sha256(bytes));
          }
          assert.ok(hashes.size >= 2, `${profileId}/${actionId} quad cards must reflect distinct frames`);
          assert.equal(prompts[0]!.settings.aspectRatio, '4:3');
          continue;
        }

        if (HEROIC_PROFILE[profileId]) {
          assert.deepEqual(result.files, ['ref2_h0.png', 'ref2_h1.png', 'prompts.json']);
          assert.deepEqual((await readdir(out)).sort(), ['prompts.json', 'ref2_h0.png', 'ref2_h1.png']);
          const h0 = await readFile(join(out, 'ref2_h0.png'));
          const h1 = await readFile(join(out, 'ref2_h1.png'));
          const grid = FACE_BUDGET.heroic_128.grid1x4;
          assert.deepEqual(pngDimensions(h0), { width: grid[0] * 10, height: grid[1] * 10 });
          assert.deepEqual(pngDimensions(h1), { width: grid[0] * 10, height: grid[1] * 10 });
          assert.notEqual(sha256(h0), sha256(h1), `${profileId}/${actionId} halves must differ`);
          assert.equal(prompts[0]!.settings.aspectRatio, '16:9');
          continue;
        }

        assert.deepEqual(result.files, ['ref2.png', 'prompts.json']);
        assert.deepEqual((await readdir(out)).sort(), ['prompts.json', 'ref2.png']);
        const png = await readFile(join(out, 'ref2.png'));
        const grid = FACE_BUDGET[archetype].grid2x4!;
        const dimensions = pngDimensions(png);
        assert.ok(dimensions.width % grid[0] === 0 && dimensions.height % grid[1] === 0, `${profileId} scaled from grid`);
        const scale = dimensions.width / grid[0];
        assert.equal(dimensions.height, grid[1] * scale, `${profileId} uniform scale`);
        assert.ok(scale >= 10, `${profileId} >=10x upscale`);
        assert.ok(Math.abs(dimensions.width / dimensions.height - 4 / 3) < 0.01, `${profileId} 4:3 card`);
        assert.equal(prompts[0]!.settings.aspectRatio, '4:3');
      }

      // One repeated walk run proves byte-level determinism for every profile.
      const first = join(root, `${profileId}-walk-determinism-a`);
      const second = join(root, `${profileId}-walk-determinism-b`);
      await synthesizeRefAction(profileId, 'walk', direction, undefined, first);
      await synthesizeRefAction(profileId, 'walk', direction, undefined, second);
      const files = await readdir(first);
      assert.deepEqual((await readdir(second)).sort(), [...files].sort());
      for (const file of files) {
        assert.deepEqual(
          await readFile(join(second, file)),
          await readFile(join(first, file)),
          `${profileId} walk ${file} must be byte-deterministic`,
        );
      }
    }
  });
});

test('composed ref2 cards carry bundled strip pixels on a magenta background', async (t) => {
  await withTemp(t, 'pxs-ref-content-', async (root) => {
    const out = join(root, 'studio');
    await synthesizeRefAction('studio_64', 'walk', 'S', undefined, out);
    const png = await readFile(join(out, 'ref2.png'));
    const decoded = decodePng(png, { maxDimension: 4096 });
    assert.deepEqual([...decoded.rgba.slice(0, 4)], [255, 0, 255, 255]);
    const colors = new Set<string>();
    for (let offset = 0; offset < decoded.rgba.length; offset += 4) {
      colors.add(`${decoded.rgba[offset]},${decoded.rgba[offset + 1]},${decoded.rgba[offset + 2]}`);
    }
    for (const color of ['255,0,255', '18,18,22', '94,98,107', '156,160,166', '216,220,227']) {
      assert.ok(colors.has(color), `composed card must contain ${color}`);
    }
  });
});

test('quad_pet_64 defaults to dog_shiba and synthesizes all four species', async (t) => {
  await withTemp(t, 'pxs-ref-quad-species-', async (root) => {
    const hashes = new Map<string, string>();
    for (const species of QUAD_PET_SPECIES) {
      const out = join(root, species);
      const result = await synthesizeRefAction('quad_pet_64', 'walk', 'SE', species, out);
      assert.deepEqual(result.files, ['ref2.png', 'prompts.json']);
      const png = await readFile(join(out, 'ref2.png'));
      assert.deepEqual(pngDimensions(png), { width: 200 * 10, height: 150 * 10 });
      hashes.set(species, sha256(png));
      const prompts = await readJson<BuiltPrompt[]>(join(out, 'prompts.json'));
      assertDualPrompts(prompts, 'action', 'quad_pet_64', 'quadruped');
      assert.equal(prompts[0]!.settings.aspectRatio, '4:3');
    }
    assert.equal(new Set(hashes.values()).size, 4, 'each species must produce a distinct card');

    const defaultOut = join(root, 'default');
    await synthesizeRefAction('quad_pet_64', 'walk', 'SE', undefined, defaultOut);
    assert.equal(sha256(await readFile(join(defaultOut, 'ref2.png'))), hashes.get('dog_shiba'));
  });
});

test('heroic_128 and heroic_128_iso8 write dual-card halves derived from bundled strips', async (t) => {
  await withTemp(t, 'pxs-ref-heroic-', async (root) => {
    const heroicDirections: Readonly<Record<string, readonly [string, string]>> = {
      heroic_128: ['S', 'E'],
      heroic_128_iso8: ['SE', 'E'],
    };
    for (const profileId of Object.keys(HEROIC_PROFILE)) {
      const [firstDirection, secondDirection] = heroicDirections[profileId]!;
      const first = join(root, profileId, 'first');
      const second = join(root, profileId, 'second');
      const result = await synthesizeRefAction(profileId, 'walk', firstDirection, undefined, first);
      assert.deepEqual(result.files, ['ref2_h0.png', 'ref2_h1.png', 'prompts.json']);
      assert.deepEqual((await readdir(first)).sort(), ['prompts.json', 'ref2_h0.png', 'ref2_h1.png']);

      const h0 = await readFile(join(first, 'ref2_h0.png'));
      const h1 = await readFile(join(first, 'ref2_h1.png'));
      assert.deepEqual(pngDimensions(h0), { width: 2560, height: 1440 });
      assert.deepEqual(pngDimensions(h1), { width: 2560, height: 1440 });
      assert.notEqual(sha256(h0), sha256(h1));
      const prompts = await readJson<BuiltPrompt[]>(join(first, 'prompts.json'));
      assertDualPrompts(prompts, 'action', 'heroic_128', `Camera & Facing: ${firstDirection}`);
      assert.equal(prompts[0]!.settings.aspectRatio, '16:9');

      await synthesizeRefAction(profileId, 'walk', secondDirection, undefined, second);
      assert.notEqual(
        sha256(await readFile(join(second, 'ref2_h0.png'))),
        sha256(h0),
        `${profileId} direction must select a different bundled strip row`,
      );

      const decoded = decodePng(h0, { maxDimension: 4096 });
      assert.deepEqual([...decoded.rgba.slice(0, 4)], [255, 0, 255, 255]);
      let hasOutline = false;
      let hasSilver = false;
      for (let offset = 0; offset < decoded.rgba.length; offset += 4) {
        const r = decoded.rgba[offset]!, g = decoded.rgba[offset + 1]!, b = decoded.rgba[offset + 2]!;
        if (r === 18 && g === 18 && b === 22) hasOutline = true;
        if (r === 216 && g === 220 && b === 227) hasSilver = true;
        if (hasOutline && hasSilver) break;
      }
      assert.ok(hasOutline && hasSilver, `${profileId} card must contain bundled strip palette pixels`);
    }
  });
});

test('ref1 writes FACE_BUDGET dual-channel prompts and only emits ref1_pose when a template exists', async (t) => {
  await withTemp(t, 'pxs-ref1-', async (root) => {
    for (const profileId of PROFILE_IDS) {
      const out = join(root, profileId);
      const result = await synthesizeRef1(profileId, undefined, out);
      const archetype = archetypeFor(profileId);
      const prompts = await readJson<BuiltPrompt[]>(join(out, 'prompts.json'));
      for (const prompt of prompts) {
        assert.equal(prompt.kind, 'ref1');
        assert.equal(prompt.settings.aspectRatio, '1:1');
        assert.ok(prompt.prompt.includes(FACE_BUDGET[archetype].proportions), `${profileId} face proportions`);
        assert.ok(prompt.prompt.includes(FACE_BUDGET[archetype].faceRule), `${profileId} face rule`);
      }
      assert.ok(prompts[0]!.prompt.includes('Mode A'));
      assert.ok(prompts[1]!.prompt.includes('MODE B MANUAL DROP'));

      if (profileId === 'quad_pet_64') {
        assert.deepEqual(result.files, ['prompts.json', 'ref1_pose.png']);
        assert.deepEqual((await readdir(out)).sort(), ['prompts.json', 'ref1_pose.png']);
        const pose = await readFile(join(out, 'ref1_pose.png'));
        assert.deepEqual(pngDimensions(pose), { width: 512, height: 512 });
        assert.deepEqual(pose, await readFile(join(MANNEQUINS_DIR, 'quad_pet_64/dog_shiba/iso8/ref1_pose_SE.png')));
      } else {
        assert.deepEqual(result.files, ['prompts.json']);
        assert.deepEqual(await readdir(out), ['prompts.json']);
      }
    }

    const poseHashes = new Map<string, string>();
    for (const species of QUAD_PET_SPECIES) {
      const out = join(root, `pose-${species}`);
      const result = await synthesizeRef1('quad_pet_64', species, out);
      assert.deepEqual(result.files, ['prompts.json', 'ref1_pose.png']);
      const pose = await readFile(join(out, 'ref1_pose.png'));
      assert.deepEqual(pose, await readFile(join(MANNEQUINS_DIR, `quad_pet_64/${species}/iso8/ref1_pose_SE.png`)));
      poseHashes.set(species, sha256(pose));
    }
    assert.equal(new Set(poseHashes.values()).size, 4, 'each species pose template must differ');
  });
});

test('library accepts every canonical direction for every profile', async (t) => {
  await withTemp(t, 'pxs-ref-directions-', async (root) => {
    for (const profileId of PROFILE_IDS) {
      const profile = getRigProfile(profileId);
      for (const direction of profile.directions.canonical) {
        const out = join(root, profileId, direction);
        const result = await synthesizeRefAction(profileId, 'idle', direction, undefined, out);
        assert.ok(result.files.length > 0, `${profileId} ${direction}`);
        const prompts = await readJson<BuiltPrompt[]>(join(out, 'prompts.json'));
        assert.ok(prompts[0]!.prompt.includes(`Camera & Facing: ${direction}`), `${profileId} ${direction} prompt`);
      }
    }
  });
});

test('unknown profile, action, direction, and species are rejected with clear errors', async (t) => {
  await withTemp(t, 'pxs-ref-errors-', async (root) => {
    const out = join(root, 'out');
    await assert.rejects(() => synthesizeRefAction('unknown_profile', 'idle', 'S', undefined, out), /unsupported rig profile: unknown_profile/);
    await assert.rejects(() => synthesizeRef1('unknown_profile', undefined, out), /unsupported rig profile: unknown_profile/);
    await assert.rejects(() => synthesizeRefAction('studio_64', 'jump', 'S', undefined, out), /unsupported action "jump" for profile studio_64/);
    await assert.rejects(() => synthesizeRefAction('side_chibi_64', 'nope', 'R', undefined, out), /unknown action "nope" for profile side_chibi_64/);
    await assert.rejects(() => synthesizeRefAction('studio_64', 'walk', 'Z', undefined, out), /unsupported direction "Z" for profile studio_64/);
    await assert.rejects(() => synthesizeRefAction('side_chibi_64', 'idle', 'S', undefined, out), /unsupported direction "S" for profile side_chibi_64/);
    await assert.rejects(() => synthesizeRefAction('quad_pet_64', 'walk', 'S', 'dragon', out), /unknown quad species: dragon/);
    await assert.rejects(() => synthesizeRef1('quad_pet_64', 'dragon', out), /unknown quad species: dragon/);
    assert.equal(existsSync(out), false, 'rejected calls must not write outputs');
  });
});

test('bundled mannequins contain only native strips, NOTICE.txt, and no pre-rendered cards', async () => {
  const expectedStrips: string[] = ['NOTICE.txt'];
  for (const archetype of ['chibi_32', 'cozy_48', 'studio_64', 'heroic_128', 'heroic_256']) {
    for (const perspective of ['iso8', 'topdown4']) {
      for (const action of ['idle', 'walk', 'run']) expectedStrips.push(`${archetype}/${perspective}/${action}.png`);
    }
  }
  for (const action of ['idle', 'walk', 'run']) expectedStrips.push(`side_chibi_64/side2/${action}.png`);
  for (const species of QUAD_PET_SPECIES) {
    for (const file of ['idle', 'walk', 'run', 'ref1_pose_SE']) {
      expectedStrips.push(`quad_pet_64/${species}/iso8/${file}.png`);
    }
  }
  const files = await listFilesRecursive(MANNEQUINS_DIR);
  assert.deepEqual(files, [...expectedStrips].sort());
  assert.equal(files.filter((file) => file.endsWith('.png')).length, 49);
  assert.ok(files.every((file) => !file.includes('/cards/') && !file.startsWith('actions/') && !file.endsWith('jump.png') && !file.endsWith('MANNEQUIN_CATALOG.json')));

  const notice = await readFile(join(MANNEQUINS_DIR, 'NOTICE.txt'), 'utf8');
  assert.match(notice, /CC0 1\.0 Universal/);
  assert.match(notice, /nb3-pixel-character-craft/);
  assert.match(notice, /cayden970207\/nb3-pixel-character-craft/);
});
