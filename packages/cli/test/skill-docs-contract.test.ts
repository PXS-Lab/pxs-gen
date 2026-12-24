import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

const SKILLS = {
  create: 'skills/pxs-create/SKILL.md',
  character: 'skills/pxs-character-gen/SKILL.md',
  action: 'skills/pxs-action-create/SKILL.md',
  export: 'skills/pxs-character-export/SKILL.md',
} as const;

const REFRESHED_SKILLS = {
  character: SKILLS.character,
  action: SKILLS.action,
  export: SKILLS.export,
} as const;

const FROZEN_CLI_CONTRACT = [
  'ref --list-profiles',
  '--ref1',
  'rig pack',
  'rig vfx-bank',
  '--out-html',
  'image-generator',
  "composition: 'complete'",
  'omitHairLayers',
] as const;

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

test('all four skills stay under 24000 bytes and exclude retired paper-doll guidance', () => {
  for (const [name, path] of Object.entries(SKILLS)) {
    const text = readFileSync(join(REPO_ROOT, path), 'utf8');
    const bytes = Buffer.byteLength(text);
    assert.equal(bytes < 24000, true, `${name} skill must stay under 24000 bytes (got ${bytes})`);
    for (const token of RETIRED_SKILL_GUIDANCE) {
      assert.equal(text.includes(token), false, `${name} skill must not mention ${token}`);
    }
  }
});

test('all four skills use PXS-Rig terminology with zero NB3-Rig', () => {
  for (const [name, path] of Object.entries(SKILLS)) {
    const text = readFileSync(join(REPO_ROOT, path), 'utf8');
    assert.equal(text.includes('NB3-Rig'), false, `${name} skill must not mention NB3-Rig`);
    assert.equal(text.includes('PXS-Rig'), true, `${name} skill must mention PXS-Rig`);
  }
});

test('pxs-create skill teaches the one-prompt workflow', () => {
  const text = readFileSync(join(REPO_ROOT, SKILLS.create), 'utf8');
  for (const token of [
    'pxs-create',
    'image-generator',
    'rig pack',
    'rig vfx-bank',
    '--out-html',
    "composition: 'complete'",
    'omitHairLayers',
    '.pxs-gen/',
    'Pilot Gate',
    'Auxiliary Pane',
  ]) {
    assert.equal(text.includes(token), true, `pxs-create skill must mention ${token}`);
  }
});

test('refreshed skills teach the frozen CLI contract', () => {
  for (const [name, path] of Object.entries(REFRESHED_SKILLS)) {
    const text = readFileSync(join(REPO_ROOT, path), 'utf8');
    for (const token of FROZEN_CLI_CONTRACT) {
      assert.equal(text.includes(token), true, `${name} skill must mention ${token}`);
    }
  }
});

test('character skill teaches the PXS-Rig pipeline', () => {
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

test('AGY plugin manifest and logo satisfy the packaging invariants', () => {
  const pkg = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as { version: string };
  const pluginPath = join(REPO_ROOT, '.antigravity-plugin/plugin.json');
  assert.equal(existsSync(pluginPath), true, 'plugin manifest must exist');
  const plugin = JSON.parse(readFileSync(pluginPath, 'utf8')) as {
    version: string;
    name: string;
    displayName: string;
    logo: string;
    suggestedPrompts: unknown[];
  };
  assert.equal(plugin.version, pkg.version, 'plugin version must match root package.json version');
  assert.equal(plugin.name, 'pxs-gen');
  assert.equal(plugin.displayName, 'PXS-Gen');
  assert.equal(plugin.logo, 'assets/logo.svg');
  assert.equal(Array.isArray(plugin.suggestedPrompts), true);
  assert.equal(plugin.suggestedPrompts.length, 3, 'plugin must define exactly 3 suggestedPrompts');
  for (const prompt of plugin.suggestedPrompts) {
    if (typeof prompt !== 'string' || prompt.trim().length === 0) {
      assert.fail('suggestedPrompts entries must be non-empty strings');
    }
  }
  assert.equal(existsSync(join(REPO_ROOT, '.antigravity-plugin/mcp_config.json')), false);
  assert.equal(existsSync(join(REPO_ROOT, '.antigravity-plugin/sidecars')), false);

  const logoSvg = readFileSync(join(REPO_ROOT, 'assets/logo.svg'), 'utf8');
  assert.equal(logoSvg.includes('viewBox="0 0 128 128"'), true, 'logo must use a 128x128 viewBox');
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
