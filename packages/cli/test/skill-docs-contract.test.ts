import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

const SKILLS = {
  character: 'skills/pxs-character-gen/SKILL.md',
  action: 'skills/pxs-action-create/SKILL.md',
  export: 'skills/pxs-character-export/SKILL.md',
} as const;

const SPECS = {
  export: '.agents/specs/architecture/export-adapters-and-release.md',
  protocol: '.agents/specs/architecture/nb3-rig-protocol-and-layers.md',
  workflow: '.agents/specs/architecture/nb3-production-workflow.md',
} as const;

const RETIRED_SKILL_GUIDANCE = [
  'pxs-gen/2.0',
  'pxs-action-ext/2.0',
  'humanoid-64',
  'actionLib',
  'starter-humanoid',
] as const;

test('all three skills exclude retired paper-doll guidance', () => {
  for (const [name, path] of Object.entries(SKILLS)) {
    const text = readFileSync(join(REPO_ROOT, path), 'utf8');
    for (const token of RETIRED_SKILL_GUIDANCE) {
      assert.equal(text.includes(token), false, `${name} skill must not mention ${token}`);
    }
  }
});

test('character skill teaches the NB3-Rig pipeline', () => {
  const text = readFileSync(join(REPO_ROOT, SKILLS.character), 'utf8');
  for (const token of [
    'pxs-rig-character/1',
    'rle-b64/1',
    'pxs-gen ref',
    'pxs-gen extract',
    'rig compile',
    'pxs-gen preview',
    'pxs-gen export',
  ]) {
    assert.equal(text.includes(token), true, `character skill must mention ${token}`);
  }
});

test('action skill teaches pxs-action/1 authoring and compilation', () => {
  const text = readFileSync(join(REPO_ROOT, SKILLS.action), 'utf8');
  for (const token of [
    'pxs-action/1',
    'ref --action',
    'extract',
    'rig compile',
    'taxonomy',
    'weaponSocket',
  ]) {
    assert.equal(text.includes(token), true, `action skill must mention ${token}`);
  }
});

test('export skill documents rig export formats and overrides', () => {
  const text = readFileSync(join(REPO_ROOT, SKILLS.export), 'utf8');
  for (const token of [
    'pxs-gen/rig-export-manifest/1',
    'indexed',
    'lut',
    '--slots-file',
    '--outfit',
  ]) {
    assert.equal(text.includes(token), true, `export skill must mention ${token}`);
  }
});

test('export and adapter spec reflects the shipped CLI and rig adapters', () => {
  const text = readFileSync(join(REPO_ROOT, SPECS.export), 'utf8');
  for (const token of [
    'pxs-gen ref',
    'pxs-gen extract',
    'pxs-gen rig compile',
    'pxs-gen rig stats',
    'pxs-gen rig transcode',
    'RIG_PROFILES',
    'createRigPlayer',
    'RigController',
    'definePxsRig',
    '<pxs-rig>',
    'pxs-gen/rig-export-manifest/1',
    'indexed',
    'lut',
  ]) {
    assert.equal(text.includes(token), true, `export spec must mention ${token}`);
  }
  for (const stale of [
    'There are no current `ref`, `extract` or `rig` production subcommands',
    'card/extraction/compilation live in the workspace library',
    'Neither package reads `pxs-rig-character/1` bundles',
    'The Beat 3 adapter upgrade',
    'current runtime/render-canvas2d behavior remains V2-only',
  ]) {
    assert.equal(text.includes(stale), false, `export spec must not retain stale statement: ${stale}`);
  }
});

test('protocol spec reflects all implemented profiles and shared weapon_float helper', () => {
  const text = readFileSync(join(REPO_ROOT, SPECS.protocol), 'utf8');
  for (const token of [
    'RIG_PROFILES',
    'side_chibi_64',
    'cozy_48',
    'cozy_48_iso8',
    'studio_64',
    'resolveWeaponFloatSocket',
    'pxs-slot-overrides/1',
  ]) {
    assert.equal(text.includes(token), true, `protocol spec must mention ${token}`);
  }
  for (const stale of [
    '`RIG_PROFILES` ships only `side_chibi_64`',
    'as future template ids',
  ]) {
    assert.equal(text.includes(stale), false, `protocol spec must not retain stale statement: ${stale}`);
  }
});

test('production workflow spec exposes the NB3-Rig pipeline through the CLI', () => {
  const text = readFileSync(join(REPO_ROOT, SPECS.workflow), 'utf8');
  for (const token of [
    'pxs-gen ref',
    'pxs-gen extract',
    'pxs-gen rig compile',
    'pxs-gen rig stats',
    'pxs-gen rig transcode',
    'pxs-rig-character/1',
  ]) {
    assert.equal(text.includes(token), true, `workflow spec must mention ${token}`);
  }
  assert.equal(
    text.includes('card/extraction/compilation live in the workspace library'),
    false,
    'workflow spec must not describe CLI-exposed pipeline as workspace-library-only',
  );
});
