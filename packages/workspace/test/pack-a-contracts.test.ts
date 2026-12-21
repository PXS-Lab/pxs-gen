import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { emitAction, renderSide2Frame, type ActionKeyframe, type ActionSpec } from '../src/ik-emitter.ts';
import { compileRigCharacter } from '../src/rig-pipeline.ts';
import { SIDE_CHIBI_64_PROFILE } from '../src/rig-profile.ts';

const ACTIONS_DIR = fileURLToPath(new URL('../actions/side_chibi_64', import.meta.url));

const loadAction = async (id: string): Promise<ActionSpec> => JSON.parse(
  await readFile(join(ACTIONS_DIR, `${id}.json`), 'utf8'),
) as ActionSpec;


const hashFrame = (candidate: ActionKeyframe, frameIndex: number, actionId: string): string => {
  const rendered = renderSide2Frame(candidate, SIDE_CHIBI_64_PROFILE, frameIndex, actionId);
  const hash = createHash('sha256');
  hash.update('rgba\0');
  hash.update(rendered.rgba);
  hash.update('partIds\0');
  hash.update(rendered.partIds);
  return hash.digest('hex');
};

const ROLL_HEAD_FOLLOW = { base: 0.35, slope: 0.006, cap: 0.9 } as const;
const ROLL_FRAME_HASHES = [
  '0cf7ef4027488af0a7e0f7169564d986f09db92b2f902779c332da73b41b7642',
  '78538cb2d1466a30171f7f2ae70bd13d1b642fb98071d6b2883c724e4ce7a1fe',
  '03b69fc1af7d7834a089fb111d903c155bc403bf1bf8e369bd7743280df1087e',
  '11073051204fde9613cac788330be180ebca90ce17df7299a1ad7d75c5f3fc34',
] as const;

test('authored taxonomy round-trips through single- and multi-direction compilation while legacy actions omit it', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'pxs-pack-a-contracts-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const idle = await loadAction('idle');
  const cardPath = join(root, 'card.png');
  await writeFile(cardPath, emitAction({ action: idle, profile: SIDE_CHIBI_64_PROFILE }).card.png);

  const singleTaxonomy = {
    canonicalId: 'sword_ready',
    category: 'combat' as const,
    weaponClass: 'sword' as const,
    styleVariant: 'default' as const,
    aliases: ['sword_ready'],
    combo: { group: 'sword', step: 1, total: 3, next: 'sword_follow' },
  };
  const multiTaxonomy = {
    canonicalId: 'heavy_ready',
    category: 'combat' as const,
    weaponClass: 'heavy' as const,
    aliases: ['heavy_ready'],
    combo: { group: 'heavy', step: 2, total: 4 },
  };
  const keyframes = (id: string, taxonomy?: ActionSpec['taxonomy']): ActionSpec => ({
    schemaVersion: 'pxs-action/1',
    id,
    profile: 'side_chibi_64',
    direction: 'R',
    frameDurationMs: 180,
    loop: true,
    weaponSocket: 'weapon_float',
    ...(taxonomy === undefined ? {} : { taxonomy }),
    frames: idle.frames,
  });

  const bundle = await compileRigCharacter({
    id: 'pack_a_contracts',
    profile: SIDE_CHIBI_64_PROFILE,
    actions: [
      { id: 'idle', rawPath: cardPath, baseRawPath: cardPath, keyframes: keyframes('idle', singleTaxonomy) },
      {
        id: 'walk',
        frameDurationMs: 180,
        loop: true,
        weaponSocket: 'weapon_float',
        directions: {
          R: { rawPath: cardPath, baseRawPath: cardPath, keyframes: keyframes('walk', multiTaxonomy) },
        },
      },
      { id: 'hit', rawPath: cardPath, baseRawPath: cardPath, keyframes: keyframes('hit') },
    ],
    gear: [],
  });

  assert.deepEqual(bundle.actions.idle!.taxonomy, singleTaxonomy, 'single-direction taxonomy must survive compilation');
  assert.deepEqual(Object.keys(bundle.actions.walk!.directions ?? {}), ['R']);
  assert.deepEqual(bundle.actions.walk!.taxonomy, multiTaxonomy, 'multi-direction taxonomy must survive compilation');
  assert.equal(Object.hasOwn(bundle.actions.hit!, 'taxonomy'), false, 'legacy action without taxonomy must omit the field');
});

test('custom headFollow data changes a non-roll frame while defaults preserve legacy output', async () => {
  const death = await loadAction('death');
  const frame: ActionKeyframe = death.frames[2]!;
  const legacy = hashFrame(frame, 2, 'death');
  assert.equal(
    hashFrame({ ...frame, headFollow: { base: 0.15, slope: 0.002, cap: 0.35 } }, 2, 'death'),
    legacy,
    'explicit default headFollow must match omitting it',
  );
  assert.notEqual(
    hashFrame({ ...frame, headFollow: { base: 0.5, slope: 0.01, cap: 0.9 } }, 2, 'death'),
    legacy,
    'custom headFollow curve must change a non-roll action',
  );
});

test('roll declares the current headFollow curve and preserves its frame baselines', async () => {
  const roll = await loadAction('roll');
  assert.equal(roll.frames.length, ROLL_FRAME_HASHES.length);
  roll.frames.forEach((frame, index) => {
    assert.deepEqual(frame.headFollow, ROLL_HEAD_FOLLOW, `roll frame ${index + 1} headFollow`);
    assert.equal(hashFrame(frame, index, 'roll'), ROLL_FRAME_HASHES[index], `roll frame ${index + 1} changed from baseline`);
    const { headFollow: _declared, ...defaultFrame } = frame;
    assert.notEqual(hashFrame(defaultFrame, index, 'roll'), ROLL_FRAME_HASHES[index], `roll frame ${index + 1} must rely on its declared curve`);
  });
});
