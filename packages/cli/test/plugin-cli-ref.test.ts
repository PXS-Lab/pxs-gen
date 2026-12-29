import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import type { TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';

import { canonicalStringify, FACE_BUDGET, PROFILE_ARCHETYPE, RIG_PROFILES } from '@pxs-gen/pipeline';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const CLI_BIN = join(REPO_ROOT, 'packages/cli/src/bin.ts');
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
const SIMPLE_IDS = ['idle', 'walk', 'run'] as const;
const SPECIES = ['cat_chibi', 'dog_shiba', 'fox_spirit', 'teacup_piggy'] as const;

type CliChild = SpawnSyncReturns<string>;

function runCli(args: readonly string[], cwd = REPO_ROOT): CliChild {
  const child = spawnSync(process.execPath, [CLI_BIN, ...args], { cwd, encoding: 'utf8' });
  assert.ifError(child.error);
  return child;
}

function parseError(stderr: string): { code: string; message: string } {
  const error = JSON.parse(stderr) as { code: string; message: string };
  assert.equal(typeof error.code, 'string');
  assert.equal(typeof error.message, 'string');
  return error;
}

function assertSuccess<T = unknown>(child: CliChild): T {
  assert.equal(child.status, 0, child.stderr || child.stdout);
  assert.equal(child.stderr, '');
  const result = JSON.parse(child.stdout) as T;
  assert.equal(child.stdout, `${canonicalStringify(result)}\n`);
  return result;
}

function assertFailure(
  child: CliChild,
  expected: { codes: readonly string[]; message: RegExp },
): { code: string; message: string } {
  assert.notEqual(child.status, 0, child.stdout || child.stderr);
  assert.equal(child.stdout, '');
  const error = parseError(child.stderr);
  assert.ok(expected.codes.includes(error.code), child.stderr);
  assert.match(error.message, expected.message);
  return error;
}

function makeTemp(t: TestContext, prefix: string): string {
  const root = mkdtempSync(join(tmpdir(), prefix));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

function expectedFiles(profile: string): string[] {
  if (profile === 'side_chibi_64') return ['partIdMask.png', 'prompts.json', 'ref2.png', 'sockets.json'];
  if (profile === 'heroic_128' || profile === 'heroic_128_iso8') return ['prompts.json', 'ref2_h0.png', 'ref2_h1.png'];
  if (profile === 'heroic_256' || profile === 'heroic_256_iso8') return ['prompts.json', 'ref2_h0.png', 'ref2_h1.png', 'ref2_h2.png', 'ref2_h3.png'];
  return ['prompts.json', 'ref2.png'];
}

test('ref --list-profiles returns the frozen profile, action, and species schema without writing files', (t) => {
  const cwd = makeTemp(t, 'pxs-cli-ref-profiles-');
  const result = assertSuccess<{
    profiles: string[];
    actions: Record<string, string[]>;
    species: string[];
  }>(runCli(['ref', '--list-profiles'], cwd));
  assert.deepEqual(result, {
    profiles: [...PROFILE_IDS],
    actions: {
      side_chibi_64: [...PRESET_IDS],
      cozy_48: [...SIMPLE_IDS],
      cozy_48_iso8: [...SIMPLE_IDS],
      studio_64: [...SIMPLE_IDS],
      studio_64_iso8: [...SIMPLE_IDS],
      chibi_32: [...SIMPLE_IDS],
      chibi_32_iso8: [...SIMPLE_IDS],
      heroic_128: [...SIMPLE_IDS],
      heroic_128_iso8: [...SIMPLE_IDS],
      heroic_256: [...SIMPLE_IDS],
      heroic_256_iso8: [...SIMPLE_IDS],
      quad_pet_64: [...SIMPLE_IDS],
    },
    species: [...SPECIES],
  });
  assert.deepEqual(result.profiles, Object.keys(RIG_PROFILES));
  assert.deepEqual(readdirSync(cwd), []);
});

test('ref --ref1 writes prompts and only emits ref1_pose.png where a pose template exists', (t) => {
  const root = makeTemp(t, 'pxs-cli-ref-ref1-');
  const sideOut = join(root, 'side');
  const side = assertSuccess<{ profile: string; out: string; files: string[]; species?: string }>(
    runCli(['ref', '--ref1', '--profile', 'side_chibi_64', '--out', sideOut]),
  );
  assert.equal(side.profile, 'side_chibi_64');
  assert.equal(side.out, sideOut);
  assert.deepEqual(side.files, ['prompts.json']);
  assert.equal(existsSync(join(sideOut, 'ref1_pose.png')), false);
  assert.deepEqual(readdirSync(sideOut), ['prompts.json']);
  const sidePrompts = readJson<Array<{ channel: string; kind: string; prompt: string }>>(join(sideOut, 'prompts.json'));
  assert.deepEqual(sidePrompts.map((prompt) => prompt.channel), ['A', 'B']);
  assert.ok(sidePrompts.every((prompt) => prompt.kind === 'ref1'));
  const sideArchetype = (PROFILE_ARCHETYPE.side_chibi_64 ?? 'side_chibi_64') as keyof typeof FACE_BUDGET;
  assert.ok(sidePrompts[0]!.prompt.includes(FACE_BUDGET[sideArchetype].faceRule));
  assert.ok(sidePrompts[0]!.prompt.includes(FACE_BUDGET[sideArchetype].proportions));

  const quadOut = join(root, 'quad');
  const quad = assertSuccess<{ profile: string; species: string; out: string; files: string[] }>(
    runCli(['ref', '--ref1', '--profile', 'quad_pet_64', '--out', quadOut]),
  );
  assert.equal(quad.species, 'dog_shiba');
  assert.deepEqual(quad.files, ['prompts.json', 'ref1_pose.png']);
  assert.deepEqual(readdirSync(quadOut).sort(), ['prompts.json', 'ref1_pose.png']);

  const foxOut = join(root, 'fox');
  const fox = assertSuccess<{ species: string }>(
    runCli(['ref', '--ref1', '--profile', 'quad_pet_64', '--species', 'fox_spirit', '--out', foxOut]),
  );
  assert.equal(fox.species, 'fox_spirit');
  assert.equal(existsSync(join(foxOut, 'ref1_pose.png')), true);
});

test('ref --id synthesizes idle cards for all 12 profiles with the frozen outputs', (t) => {
  const root = makeTemp(t, 'pxs-cli-ref-id-all-');
  for (const profile of PROFILE_IDS) {
    const out = join(root, profile);
    const result = assertSuccess<{ actionId: string; profile: string; direction: string; out: string; files: string[] }>(
      runCli(['ref', '--id', 'idle', '--profile', profile, '--out', out]),
    );
    assert.equal(result.actionId, 'idle', profile);
    assert.equal(result.profile, profile, profile);
    assert.equal(result.direction, profile === 'side_chibi_64' ? 'R' : 'S', profile);
    assert.equal(result.out, out, profile);
    assert.deepEqual(result.files.slice().sort(), expectedFiles(profile), profile);
    const written = readdirSync(out).sort();
    assert.deepEqual(written, expectedFiles(profile), profile);
    for (const file of written) {
      assert.ok(readFileSync(join(out, file)).length > 0, `${profile}/${file} must not be empty`);
    }
    const prompts = readJson<Array<{ channel: string; kind: string }>>(join(out, 'prompts.json'));
    assert.deepEqual(prompts.map((prompt) => prompt.channel), ['A', 'B'], profile);
    assert.ok(prompts.every((prompt) => prompt.kind === 'action'), profile);
  }
});

test('ref --id quad_pet_64 defaults dog_shiba and honors explicit species', (t) => {
  const root = makeTemp(t, 'pxs-cli-ref-quad-');
  const defaultOut = join(root, 'default');
  const dogOut = join(root, 'dog');
  const catOut = join(root, 'cat');
  const defaultResult = assertSuccess<{ species: string; files: string[] }>(
    runCli(['ref', '--id', 'walk', '--profile', 'quad_pet_64', '--out', defaultOut]),
  );
  assert.equal(defaultResult.species, 'dog_shiba');
  const dogResult = assertSuccess<{ species: string }>(
    runCli(['ref', '--id', 'walk', '--profile', 'quad_pet_64', '--species', 'dog_shiba', '--out', dogOut]),
  );
  assert.equal(dogResult.species, 'dog_shiba');
  const catResult = assertSuccess<{ species: string }>(
    runCli(['ref', '--id', 'walk', '--profile', 'quad_pet_64', '--species', 'cat_chibi', '--out', catOut]),
  );
  assert.equal(catResult.species, 'cat_chibi');
  assert.deepEqual(readFileSync(join(defaultOut, 'ref2.png')), readFileSync(join(dogOut, 'ref2.png')));
  assert.deepEqual(readFileSync(join(defaultOut, 'prompts.json')), readFileSync(join(dogOut, 'prompts.json')));
  assert.notDeepEqual(readFileSync(join(defaultOut, 'ref2.png')), readFileSync(join(catOut, 'ref2.png')));
});

test('ref --id writes dual cards for heroic_128 and heroic_128_iso8', (t) => {
  const root = makeTemp(t, 'pxs-cli-ref-heroic-');
  for (const profile of ['heroic_128', 'heroic_128_iso8'] as const) {
    const out = join(root, profile);
    const result = assertSuccess<{ files: string[]; actionId: string }>(
      runCli(['ref', '--id', 'walk', '--profile', profile, '--dir', 'S', '--out', out]),
    );
    assert.equal(result.actionId, 'walk');
    assert.deepEqual(result.files.slice().sort(), ['prompts.json', 'ref2_h0.png', 'ref2_h1.png']);
    assert.deepEqual(readdirSync(out).sort(), ['prompts.json', 'ref2_h0.png', 'ref2_h1.png']);
    assert.equal(existsSync(join(out, 'ref2.png')), false);
    assert.notDeepEqual(readFileSync(join(out, 'ref2_h0.png')), readFileSync(join(out, 'ref2_h1.png')));
  }
});

test('ref --id --dir all writes each canonical direction under <out>/<DIR>', (t) => {
  const root = makeTemp(t, 'pxs-cli-ref-dir-all-');
  const studioOut = join(root, 'studio');
  const studio = assertSuccess<{ direction: string; files: string[] }>(
    runCli(['ref', '--id', 'walk', '--profile', 'studio_64', '--dir', 'all', '--out', studioOut]),
  );
  assert.equal(studio.direction, 'all');
  assert.deepEqual(studio.files, [
    join('S', 'ref2.png'), join('S', 'prompts.json'),
    join('E', 'ref2.png'), join('E', 'prompts.json'),
    join('N', 'ref2.png'), join('N', 'prompts.json'),
  ]);
  assert.deepEqual(readdirSync(studioOut).sort(), ['E', 'N', 'S']);
  for (const dir of ['S', 'E', 'N']) {
    assert.deepEqual(readdirSync(join(studioOut, dir)).sort(), ['prompts.json', 'ref2.png'], dir);
  }

  const sideOut = join(root, 'side');
  const side = assertSuccess<{ files: string[] }>(
    runCli(['ref', '--id', 'idle', '--profile', 'side_chibi_64', '--dir', 'all', '--out', sideOut]),
  );
  assert.deepEqual(side.files, [
    join('R', 'ref2.png'), join('R', 'partIdMask.png'), join('R', 'sockets.json'), join('R', 'prompts.json'),
  ]);
  assert.deepEqual(readdirSync(sideOut), ['R']);
  assert.deepEqual(readdirSync(join(sideOut, 'R')).sort(), expectedFiles('side_chibi_64'));
});

test('ref rejects invalid flags, profiles, actions, directions, species, and mode combinations', (t) => {
  const root = makeTemp(t, 'pxs-cli-ref-invalid-');
  const actionPath = join(ACTION_DIR, 'idle.json');
  const cases = [
    { args: ['ref'], codes: ['USAGE'], message: /ref/ },
    { args: ['ref', '--list-profiles', '--out', join(root, 'list-out')], codes: ['USAGE'], message: /--list-profiles/ },
    { args: ['ref', '--list-profiles', '--ref1'], codes: ['USAGE'], message: /--list-profiles/ },
    { args: ['ref', '--bogus', '--out', join(root, 'bogus')], codes: ['USAGE'], message: /--bogus/ },
    { args: ['ref', '--ref1', '--id', 'idle', '--profile', 'side_chibi_64', '--out', join(root, 'ref1-id')], codes: ['USAGE'], message: /--ref1/ },
    { args: ['ref', '--ref1', '--profile', 'side_chibi_64', '--dir', 'all', '--out', join(root, 'ref1-dir')], codes: ['USAGE'], message: /--dir/ },
    { args: ['ref', '--ref1', '--out', join(root, 'ref1-profile')], codes: ['USAGE'], message: /--profile/ },
    { args: ['ref', '--ref1', '--profile', 'unknown-profile', '--out', join(root, 'ref1-unknown')], codes: ['INPUT_INVALID'], message: /unknown-profile/ },
    { args: ['ref', '--ref1', '--profile', 'quad_pet_64', '--species', 'dragon', '--out', join(root, 'ref1-species')], codes: ['INPUT_INVALID'], message: /dragon/ },
    { args: ['ref', '--ref1', '--profile', 'side_chibi_64', '--species', 'dog_shiba', '--out', join(root, 'ref1-species-profile')], codes: ['INPUT_INVALID'], message: /--species/ },
    { args: ['ref', '--id', 'idle', '--profile', 'unknown-profile', '--out', join(root, 'id-profile')], codes: ['INPUT_INVALID'], message: /unknown-profile/ },
    { args: ['ref', '--id', 'jump', '--profile', 'studio_64', '--out', join(root, 'id-action')], codes: ['INPUT_INVALID'], message: /jump/ },
    { args: ['ref', '--id', 'idle', '--profile', 'studio_64', '--dir', 'SE', '--out', join(root, 'id-dir')], codes: ['INPUT_INVALID'], message: /SE/ },
    { args: ['ref', '--id', 'idle', '--profile', 'side_chibi_64', '--dir', 'Q', '--out', join(root, 'id-bad-dir')], codes: ['INPUT_INVALID'], message: /Q/ },
    { args: ['ref', '--id', 'idle', '--profile', 'quad_pet_64', '--species', 'dragon', '--out', join(root, 'id-species')], codes: ['INPUT_INVALID'], message: /dragon/ },
    { args: ['ref', '--id', 'idle', '--profile', 'side_chibi_64', '--species', 'dog_shiba', '--out', join(root, 'id-species-profile')], codes: ['INPUT_INVALID'], message: /--species/ },
    { args: ['ref', '--id', 'idle', '--profile', 'side_chibi_64'], codes: ['USAGE'], message: /--out/ },
    { args: ['ref', '--action', actionPath, '--profile', 'side_chibi_64', '--dir', 'all', '--out', join(root, 'action-dir')], codes: ['INPUT_INVALID'], message: /all/ },
    { args: ['ref', '--action', actionPath, '--profile', 'side_chibi_64', '--species', 'cat_chibi', '--out', join(root, 'action-species')], codes: ['USAGE'], message: /--species/ },
    { args: ['ref', '--id', 'walk', '--profile', 'side_chibi_64', '--layout', '2x4', '--out', join(root, 'side-layout-2x4')], codes: ['INPUT_INVALID'], message: /layout 2x4 is unsupported for profile side_chibi_64/ },
    { args: ['ref', '--id', 'walk', '--profile', 'studio_64', '--layout', '1x4', '--out', join(root, 'studio-layout-1x4')], codes: ['INPUT_INVALID'], message: /layout 1x4 is unsupported for profile studio_64/ },
    { args: ['ref', '--id', 'walk', '--profile', 'heroic_128', '--layout', '3x3', '--out', join(root, 'bad-layout')], codes: ['INPUT_INVALID'], message: /invalid layout "3x3"/ },
    { args: ['ref', '--ref1', '--profile', 'studio_64', '--layout', '2x4', '--out', join(root, 'ref1-layout')], codes: ['USAGE'], message: /--layout/ },
    { args: ['ref', '--action', actionPath, '--profile', 'side_chibi_64', '--layout', '1x4', '--out', join(root, 'action-layout')], codes: ['USAGE'], message: /--layout/ },
    { args: ['ref', '--id', 'walk', '--profile', 'heroic_128', '--background', 'invalid', '--out', join(root, 'bad-bg')], codes: ['INPUT_INVALID'], message: /invalid background "invalid"/ },
  ] as const;
  for (const { args, codes, message } of cases) {
    assertFailure(runCli(args), { codes, message });
  }
  assert.deepEqual(readdirSync(root), [], 'invalid ref invocations write no outputs');
});

test('ref --id heroic_128 --layout 2x4 writes 3200x2400 single card with 4K transparent prompts and honors --background magenta', (t) => {
  const root = makeTemp(t, 'pxs-cli-ref-heroic-2x4-');
  const transparentOut = join(root, 'transparent');
  const transparent = assertSuccess<{ files: string[]; actionId: string; profile: string }>(
    runCli(['ref', '--id', 'walk', '--profile', 'heroic_128', '--layout', '2x4', '--out', transparentOut]),
  );
  assert.equal(transparent.actionId, 'walk');
  assert.equal(transparent.profile, 'heroic_128');
  assert.deepEqual(transparent.files.slice().sort(), ['prompts.json', 'ref2.png']);
  assert.deepEqual(readdirSync(transparentOut).sort(), ['prompts.json', 'ref2.png']);
  const ref2Bytes = readFileSync(join(transparentOut, 'ref2.png'));
  assert.equal(ref2Bytes.readUInt32BE(16), 3200);
  assert.equal(ref2Bytes.readUInt32BE(20), 2400);
  const transparentPrompts = readJson<Array<{
    channel: string;
    prompt: string;
    settings: { aspectRatio: string; resolution: string; nb3: { imageSize: string; background: string; cliCommand: string } };
  }>>(join(transparentOut, 'prompts.json'));
  for (const entry of transparentPrompts) {
    assert.equal(entry.settings.aspectRatio, '4:3');
    assert.equal(entry.settings.resolution, '4K');
    assert.equal(entry.settings.nb3.imageSize, '4K');
    assert.equal(entry.settings.nb3.background, 'transparent');
    assert.match(entry.settings.nb3.cliCommand, /--aspect-ratio 4:3/);
    assert.match(entry.settings.nb3.cliCommand, /--image-size 4K/);
    assert.match(entry.settings.nb3.cliCommand, /--background transparent/);
    assert.doesNotMatch(entry.prompt, /#ff00ff/i);
  }

  const magentaOut = join(root, 'magenta');
  assertSuccess(
    runCli(['ref', '--id', 'walk', '--profile', 'heroic_128', '--layout', '2x4', '--background', 'magenta', '--out', magentaOut]),
  );
  const magentaPrompts = readJson<Array<{
    channel: string;
    prompt: string;
    settings: { aspectRatio: string; resolution: string; nb3: { imageSize: string; background: string; cliCommand: string } };
  }>>(join(magentaOut, 'prompts.json'));
  for (const entry of magentaPrompts) {
    assert.equal(entry.settings.aspectRatio, '4:3');
    assert.equal(entry.settings.resolution, '4K');
    assert.equal(entry.settings.nb3.imageSize, '4K');
    assert.equal(entry.settings.nb3.background, 'opaque');
    assert.ok(!entry.settings.nb3.cliCommand.includes('--background transparent'));
    assert.ok(entry.prompt.includes('#FF00FF'));
  }
});

test('ref --id heroic_256 supports default 1x2 quad cards and --layout 1x4 dual 4K cards', (t) => {
  const root = makeTemp(t, 'pxs-cli-ref-heroic-256-');
  const qOut = join(root, 'quad');
  const quad = assertSuccess<{ files: string[]; profile: string }>(
    runCli(['ref', '--id', 'walk', '--profile', 'heroic_256', '--out', qOut]),
  );
  assert.equal(quad.profile, 'heroic_256');
  assert.deepEqual(quad.files.slice().sort(), ['prompts.json', 'ref2_h0.png', 'ref2_h1.png', 'ref2_h2.png', 'ref2_h3.png']);
  for (let i = 0; i < 4; i += 1) {
    const b = readFileSync(join(qOut, `ref2_h${i}.png`));
    assert.equal(b.readUInt32BE(16), 2880);
    assert.equal(b.readUInt32BE(20), 2160);
  }
  const qPrompts = readJson<Array<{ settings: { aspectRatio: string; resolution: string; nb3: { imageSize: string } } }>>(join(qOut, 'prompts.json'));
  for (const p of qPrompts) {
    assert.equal(p.settings.aspectRatio, '4:3');
    assert.equal(p.settings.resolution, '2K');
    assert.equal(p.settings.nb3.imageSize, '2K');
  }

  const dOut = join(root, 'dual');
  const dual = assertSuccess<{ files: string[]; profile: string }>(
    runCli(['ref', '--id', 'walk', '--profile', 'heroic_256_iso8', '--dir', 'SE', '--layout', '1x4', '--out', dOut]),
  );
  assert.equal(dual.profile, 'heroic_256_iso8');
  assert.deepEqual(dual.files.slice().sort(), ['prompts.json', 'ref2_h0.png', 'ref2_h1.png']);
  for (let i = 0; i < 2; i += 1) {
    const b = readFileSync(join(dOut, `ref2_h${i}.png`));
    assert.equal(b.readUInt32BE(16), 4096);
    assert.equal(b.readUInt32BE(20), 2304);
  }
  const dPrompts = readJson<Array<{ settings: { aspectRatio: string; resolution: string; nb3: { imageSize: string } } }>>(join(dOut, 'prompts.json'));
  for (const p of dPrompts) {
    assert.equal(p.settings.aspectRatio, '16:9');
    assert.equal(p.settings.resolution, '4K');
    assert.equal(p.settings.nb3.imageSize, '4K');
  }

  assertFailure(
    runCli(['ref', '--id', 'walk', '--profile', 'heroic_256', '--layout', '2x4', '--out', join(root, 'bad')]),
    { codes: ['INPUT_INVALID'], message: /layout 2x4 is unsupported for profile heroic_256/ },
  );
});
