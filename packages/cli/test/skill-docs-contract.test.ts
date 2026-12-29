import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

const SKILLS = {
  create: 'skills/pxs-create/SKILL.md',
  use: 'skills/pxs-use/SKILL.md',
  action: 'skills/pxs-action-create/SKILL.md',
  export: 'skills/pxs-character-export/SKILL.md',
} as const;

const README_DOCS = [
  'README.md',
  'README.zh-CN.md',
  '.antigravity-plugin/README.md',
] as const;

const PXS_USE_REFERENCE = 'skills/pxs-use/references/game-loop-and-engines.md';
const PXS_CREATE_ADVANCED_REFERENCE = 'skills/pxs-create/references/advanced-cli-and-layered.md';
const PXS_CREATE_MODULAR_REFERENCE = 'skills/pxs-create/references/zero-aigc-modular-pipeline.md';
const PXS_ACTION_MODULAR_REFERENCE = 'skills/pxs-action-create/references/zero-aigc-modular-action.md';

const REFERENCE_DOCS = [
  PXS_USE_REFERENCE,
  'skills/pxs-create/references/integration.md',
  PXS_CREATE_ADVANCED_REFERENCE,
  PXS_CREATE_MODULAR_REFERENCE,
  PXS_ACTION_MODULAR_REFERENCE,
] as const;

const REFRESHED_SKILLS = {
  create: SKILLS.create,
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
  viewer: '.agents/specs/architecture/viewer-and-slot-calibration.md',
} as const;

const RETIRED_SKILL_GUIDANCE = [
  'pxs-character-gen',
  'pxs-gen/2.0',
  'pxs-action-ext/2.0',
  'humanoid-64',
  'actionLib',
  'starter-humanoid',
] as const;

const NEXT_DIST_TAG_PATTERNS = [
  '/npm/v/pxs-gen/next',
  '/npm/v/%40pxs-gen%2Fcli/next',
  '@pxs-gen/cli@next',
  'pxs-gen@next',
] as const;

test('all four skills stay under 24000 bytes and exclude retired paper-doll guidance', () => {
  assert.equal(existsSync(join(REPO_ROOT, 'skills/pxs-character-gen')), false, 'retired pxs-character-gen directory must not exist');
  for (const [name, path] of Object.entries(SKILLS)) {
    const text = readFileSync(join(REPO_ROOT, path), 'utf8');
    const bytes = Buffer.byteLength(text);
    assert.equal(bytes < 24000, true, `${name} skill must stay under 24000 bytes (got ${bytes})`);
    for (const token of RETIRED_SKILL_GUIDANCE) {
      assert.equal(text.includes(token), false, `${name} skill must not mention ${token}`);
    }
  }
  for (const path of REFERENCE_DOCS) {
    const text = readFileSync(join(REPO_ROOT, path), 'utf8');
    for (const token of RETIRED_SKILL_GUIDANCE) {
      assert.equal(text.includes(token), false, `${path} must not mention ${token}`);
    }
  }
});

test('all four skills use PXS-Rig terminology with zero NB3-Rig or Live2D-style', () => {
  for (const [name, path] of Object.entries(SKILLS)) {
    const text = readFileSync(join(REPO_ROOT, path), 'utf8');
    assert.equal(text.includes('NB3-Rig'), false, `${name} skill must not mention NB3-Rig`);
    assert.equal(text.includes('Live2D-style'), false, `${name} skill must not mention Live2D-style`);
    assert.equal(text.includes('PXS-Rig'), true, `${name} skill must mention PXS-Rig`);
  }
  for (const path of REFERENCE_DOCS) {
    const text = readFileSync(join(REPO_ROOT, path), 'utf8');
    assert.equal(text.includes('NB3-Rig'), false, `${path} must not mention NB3-Rig`);
    assert.equal(text.includes('Live2D-style'), false, `${path} must not mention Live2D-style`);
  }
});

test('skills, references and READMEs do not hardcode release versions', () => {
  const docs = [...Object.values(SKILLS), ...README_DOCS, 'llms.txt', ...REFERENCE_DOCS];
  for (const path of docs) {
    const text = readFileSync(join(REPO_ROOT, path), 'utf8');
    assert.equal(/0\.1\.\d+(?:-rc\.\d+)?/.test(text), false, `${path} must not hardcode a 0.1.x release version`);
  }
});

test('skills, references, READMEs and specs exclude retired pxs-character-gen and @next dist-tags (I-000201)', () => {
  for (const path of [...Object.values(SKILLS), ...REFERENCE_DOCS, ...README_DOCS, 'llms.txt', ...Object.values(SPECS)]) {
    const text = readFileSync(join(REPO_ROOT, path), 'utf8');
    assert.equal(text.includes('pxs-character-gen'), false, `${path} must not mention pxs-character-gen`);
  }
  for (const path of [...Object.values(SKILLS), ...REFERENCE_DOCS, ...README_DOCS, 'llms.txt']) {
    const text = readFileSync(join(REPO_ROOT, path), 'utf8');
    for (const token of NEXT_DIST_TAG_PATTERNS) {
      assert.equal(text.includes(token), false, `${path} must not mention ${token}`);
    }
  }
  const advancedText = readFileSync(join(REPO_ROOT, PXS_CREATE_ADVANCED_REFERENCE), 'utf8');
  for (const token of ['outfits', 'weapons', 'hats', 'snippet']) {
    assert.equal(advancedText.includes(token), true, `${PXS_CREATE_ADVANCED_REFERENCE} must mention ${token}`);
  }
});

test('pxs-use skill teaches the consumer integration surface', () => {
  const text = readFileSync(join(REPO_ROOT, SKILLS.use), 'utf8');
  for (const token of [
    'rig starter',
    'rig inspect',
    '.pxsrig',
    'definePxsRig',
    'PxsRigElement',
    'PxsRigElementAttributes',
    'PxsRigIntrinsicElements',
    'HTMLElementTagNameMap',
    'mountRig',
    'createRigPlayer',
    'pxs_preview_rig',
    'pxs_open_studio',
    'pxs_view_rig_file',
    'pxs_read_rig',
    'pxs_list_rigs',
    'preview --bundle',
    '--dir',
    '--out-html',
    'resolveActionId',
    'evaluateActionAvailability',
    'getComboChain',
    'examples/game-loop-canvas2d/',
  ]) {
    assert.equal(text.includes(token), true, `pxs-use skill must mention ${token}`);
  }
});

test('pxs-use game-loop reference covers controls and engine bridges', () => {
  const referencePath = join(REPO_ROOT, PXS_USE_REFERENCE);
  assert.equal(existsSync(referencePath), true, 'pxs-use game-loop reference must exist');
  const text = readFileSync(referencePath, 'utf8');
  assert.match(text, /WASD|`W` `A` `S` `D`/, 'reference must document WASD movement');
  assert.equal(text.includes('Space'), true, 'reference must document Space one-shot');
  assert.match(text, /1-4|`1` `2` `3` `4`/, 'reference must document 1-4 LUT switching');
  assert.equal(text.includes('Phaser'), true, 'reference must document the Phaser bridge');
  assert.equal(text.includes('PixiJS'), true, 'reference must document the PixiJS bridge');
  for (const token of [
    'resolveActionId',
    'evaluateActionAvailability',
    'getComboChain',
    '`L` / `R`',
    'Space one-shot returning to idle/run',
    'Multi-rig',
  ]) {
    assert.equal(text.includes(token), true, `reference must mention ${token}`);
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
    'pxs_preview_rig',
    'pxs_open_studio',
    '../pxs-use/SKILL.md',
    'preview --bundle',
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

test('pxs-create and its advanced CLI reference teach the full PXS-Rig pipeline', () => {
  const createText = readFileSync(join(REPO_ROOT, SKILLS.create), 'utf8');
  const advancedText = readFileSync(join(REPO_ROOT, PXS_CREATE_ADVANCED_REFERENCE), 'utf8');
  const combined = `${createText}\n${advancedText}`;
  for (const token of [
    'pxs-rig-character/1',
    'rle-b64/1',
    'pxs-gen ref',
    'pxs-gen extract',
    'rig compile',
    'rig stats',
    'rig transcode',
    'rig pack --base',
    'pxs-gen preview',
    'pxs-gen export',
    'rig starter',
    'pxs-gen rig inspect',
    '.pxsrig',
    'pxs_preview_rig',
    'pxs_open_studio',
  ]) {
    assert.equal(combined.includes(token), true, `pxs-create + advanced reference must mention ${token}`);
  }
});

test('pxs-create skill and Zero-AIGC reference teach the full modular compile workflow', () => {
  const createText = readFileSync(join(REPO_ROOT, SKILLS.create), 'utf8');
  const modularText = readFileSync(join(REPO_ROOT, PXS_CREATE_MODULAR_REFERENCE), 'utf8');
  for (const token of [
    'Zero-AIGC',
    'modular list',
    'modular compile',
    'references/zero-aigc-modular-pipeline.md',
    'references/base-body-dress-pipeline.md',
  ]) {
    assert.equal(createText.includes(token), true, `pxs-create skill must mention ${token}`);
  }
  for (const token of [
    'pxs-gen modular list',
    'pxs-gen modular compile',
    '--recipe',
    'base_female',
    'base_male',
    'RecipeBundleInput',
    'PartSpec',
    'PaletteSpec',
    'STANDARD_LAYER_ANCHORS',
    'createDefaultSymbolMap',
    'pxs-rig-character/1',
  ]) {
    assert.equal(modularText.includes(token), true, `zero-aigc-modular-pipeline.md must mention ${token}`);
  }
});

test('all four skills maintain Zero-AIGC and v0.2 Studio parity', () => {
  const actionText = readFileSync(join(REPO_ROOT, SKILLS.action), 'utf8');
  for (const token of [
    'Zero-AIGC',
    'ModularAnimationSpec',
    'modular compile',
    'references/zero-aigc-modular-action.md',
  ]) {
    assert.equal(actionText.includes(token), true, `pxs-action-create skill must mention ${token}`);
  }

  const actionModularText = readFileSync(join(REPO_ROOT, PXS_ACTION_MODULAR_REFERENCE), 'utf8');
  for (const token of [
    'ModularAnimationSpec',
    'KeyframeSpec',
    'LayerFrameTransform',
    'partOverride',
    'vfx_dual_cross',
    'RecipeBundleInput',
    'pxs-gen modular list',
    'pxs-gen modular compile',
  ]) {
    assert.equal(actionModularText.includes(token), true, `${PXS_ACTION_MODULAR_REFERENCE} must mention ${token}`);
  }

  const useText = readFileSync(join(REPO_ROOT, SKILLS.use), 'utf8');
  for (const token of ['modular compile', 'modularRigs', 'includeVfxBank', 'Play Mode', 'GIF89a']) {
    assert.equal(useText.includes(token), true, `pxs-use skill must mention ${token}`);
  }

  const exportText = readFileSync(join(REPO_ROOT, SKILLS.export), 'utf8');
  for (const token of ['modular compile', 'Zero-AIGC', 'GIF89a']) {
    assert.equal(exportText.includes(token), true, `pxs-character-export skill must mention ${token}`);
  }

  const createText = readFileSync(join(REPO_ROOT, SKILLS.create), 'utf8');
  for (const token of ['Play Mode', 'GIF89a']) {
    assert.equal(createText.includes(token), true, `pxs-create skill must mention ${token}`);
  }

  const integrationText = readFileSync(join(REPO_ROOT, 'skills/pxs-create/references/integration.md'), 'utf8');
  for (const token of ['modular compile', '<char-id>.pxsrig']) {
    assert.equal(integrationText.includes(token), true, `integration.md must mention ${token}`);
  }
});

test('skills state heroic_128 2x4 PNG dimensions and aspect-dependent 1K RGBA sizes (I-000199, I-000200)', () => {
  const createText = readFileSync(join(REPO_ROOT, SKILLS.create), 'utf8');
  const frozenRefIdRow = createText
    .split('\n')
    .find((line) => line.startsWith('| `pxs-gen ref --id <actionId>'));
  assert.ok(frozenRefIdRow, 'pxs-create must include the Frozen CLI contract row for ref --id');
  assert.equal(
    frozenRefIdRow.includes('3200x2400'),
    true,
    'pxs-create Frozen CLI contract row for ref --id must state 3200x2400 PNG dimensions (I-000199)',
  );

  for (const [name, path] of Object.entries(SKILLS)) {
    const text = readFileSync(join(REPO_ROOT, path), 'utf8');
    assert.equal(
      /returns a lossless `?1344x756`?/.test(text),
      false,
      `${name} skill must not unconditionally claim image-generator returns a lossless 1344x756 (I-000200)`,
    );
  }

  for (const [name, path] of [['create', SKILLS.create], ['action', SKILLS.action]] as const) {
    const text = readFileSync(join(REPO_ROOT, path), 'utf8');
    assert.equal(
      text.includes('`1344x756` at `16:9`') && text.includes('`1152x864` at `4:3`'),
      true,
      `${name} skill must state aspect-dependent 1K RGBA output sizes 1344x756 at 16:9 and 1152x864 at 4:3 (I-000200)`,
    );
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
    '.pxsrig',
    '.rig.json',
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
    '.pxsrig',
    '.rig.json',
  ]) {
    assert.equal(text.includes(token), true, `export skill must mention ${token}`);
  }
});

test('AGY plugin manifest and logo satisfy the packaging invariants', () => {
  const pkg = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as { version: string };
  const pluginPath = join(REPO_ROOT, '.antigravity-plugin/plugin.json');
  assert.equal(existsSync(pluginPath), true, 'plugin manifest must exist');
  const plugin = JSON.parse(readFileSync(pluginPath, 'utf8')) as {
    $schema: string;
    version: string;
    name: string;
    displayName: string;
    description: string;
    logo: string;
    suggestedPrompts: unknown[];
  };
  assert.equal(plugin.$schema, 'https://antigravity.google/schemas/v1/plugin.json');
  assert.equal(plugin.version, pkg.version, 'plugin version must match root package.json version');
  assert.equal(plugin.name, 'pxs-gen');
  assert.equal(plugin.displayName, 'PXS-Gen');
  assert.equal(
    typeof plugin.description === 'string' && plugin.description.length >= 120 && plugin.description.length <= 160,
    true,
    'plugin description must be 120-160 characters',
  );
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
  assert.equal(existsSync(join(REPO_ROOT, 'sidecars')), false, 'root sidecars/ must not exist');
  const mcpConfigPath = join(REPO_ROOT, 'mcp_config.json');
  assert.equal(existsSync(mcpConfigPath), true, 'root mcp_config.json must exist');
  const mcpConfig = JSON.parse(readFileSync(mcpConfigPath, 'utf8')) as {
    mcpServers?: { studio?: { command?: string; args?: unknown } };
    sidecars?: unknown;
  };
  assert.equal(mcpConfig.sidecars, undefined, 'root mcp_config.json must not declare sidecars');
  const studio = mcpConfig.mcpServers?.studio;
  assert.equal(studio?.command, 'node', 'mcpServers.studio.command must be "node"');
  assert.equal(Array.isArray(studio?.args), true, 'mcpServers.studio.args must be an array');
  assert.equal(
    (studio?.args as unknown[]).includes('${PLUGIN_ROOT}/scripts/pxs-mcp-studio.mjs'),
    true,
    'mcpServers.studio.args must include ${PLUGIN_ROOT}/scripts/pxs-mcp-studio.mjs',
  );

  const logoSvg = readFileSync(join(REPO_ROOT, 'assets/logo.svg'), 'utf8');
  assert.equal(logoSvg.includes('viewBox="0 0 128 128"'), true, 'logo must use a 128x128 viewBox');
  assert.equal(logoSvg.includes('width="128"'), true, 'logo must be 1:1 with width 128');
  assert.equal(logoSvg.includes('height="128"'), true, 'logo must be 1:1 with height 128');
});

test('MCP Studio docs match the six-tool writeback surface and root mcp_config.json', () => {
  const SIX_MCP_TOOLS = [
    'pxs_preview_rig',
    'pxs_open_studio',
    'pxs_view_rig_file',
    'pxs_read_rig',
    'pxs_list_rigs',
    'pxs_save_rig_overrides',
  ] as const;
  const STALE_TOOL_COUNTS = [
    'four tools',
    'five tools',
    'five-tool',
    'five PXS Studio',
    '5 tools',
    '5-tool',
    '五个工具',
  ] as const;
  const STALE_UI_COPY = [
    'Request redraw for this action',
    'Integrate into project',
    'Save Default Outfit',
  ] as const;
  const RETIRED_PACKAGE_PATHS = [
    'packages/workspace',
    '@pxs-gen/workspace',
    'packages/mcp-studio',
    '@pxs-gen/mcp-studio',
    'scripts/build-mcp-studio.ts',
  ] as const;

  const specDocs = [SPECS.export, SPECS.workflow, SPECS.viewer] as const;
  for (const path of specDocs) {
    const text = readFileSync(join(REPO_ROOT, path), 'utf8');
    assert.equal(text.includes('(Track 2 surface)'), false, `${path} must not retain Track 2 surface qualifiers`);
    for (const stale of STALE_TOOL_COUNTS) {
      assert.equal(text.includes(stale), false, `${path} must not retain stale tool count: ${stale}`);
    }
    for (const stale of RETIRED_PACKAGE_PATHS) {
      assert.equal(text.includes(stale), false, `${path} must not retain retired path: ${stale}`);
    }
    for (const token of [
      'mcp_config.json',
      'mcpServers.studio',
      '${PLUGIN_ROOT}/scripts/pxs-mcp-studio.mjs',
      ...SIX_MCP_TOOLS,
      'visibility: ["app"]',
      'sidecars/',
      'sha256',
    ]) {
      assert.equal(text.includes(token), true, `${path} must mention ${token}`);
    }
  }

  const userDocs = [
    ...README_DOCS,
    'docs/antigravity-plugin.md',
    'docs/zh-CN/antigravity-plugin.md',
    'llms.txt',
    SKILLS.use,
  ] as const;
  for (const path of userDocs) {
    const text = readFileSync(join(REPO_ROOT, path), 'utf8');
    assert.equal(text.includes('(Track 2 surface)'), false, `${path} must not retain Track 2 surface qualifiers`);
    for (const stale of STALE_TOOL_COUNTS) {
      assert.equal(text.includes(stale), false, `${path} must not retain stale tool count: ${stale}`);
    }
    for (const stale of STALE_UI_COPY) {
      assert.equal(text.includes(stale), false, `${path} must not retain stale UI copy: ${stale}`);
    }
    for (const stale of RETIRED_PACKAGE_PATHS) {
      assert.equal(text.includes(stale), false, `${path} must not retain retired path: ${stale}`);
    }
  }

  for (const path of [
    '.antigravity-plugin/README.md',
    'docs/antigravity-plugin.md',
    'docs/zh-CN/antigravity-plugin.md',
    'llms.txt',
    SKILLS.use,
  ] as const) {
    const text = readFileSync(join(REPO_ROOT, path), 'utf8');
    for (const token of SIX_MCP_TOOLS) {
      assert.equal(text.includes(token), true, `${path} must mention ${token}`);
    }
  }

  for (const path of ['.antigravity-plugin/README.md', 'docs/antigravity-plugin.md', SKILLS.use] as const) {
    const text = readFileSync(join(REPO_ROOT, path), 'utf8');
    for (const token of ['Use in Project', 'Refine…', 'Get Code', 'Reload File']) {
      assert.equal(text.includes(token), true, `${path} must reflect current Pixel Atelier v2 UI copy: ${token}`);
    }
  }

  for (const path of Object.values(SKILLS)) {
    const text = readFileSync(join(REPO_ROOT, path), 'utf8');
    for (const stale of STALE_UI_COPY) {
      assert.equal(text.includes(stale), false, `${path} must not retain stale UI copy: ${stale}`);
    }
    for (const stale of RETIRED_PACKAGE_PATHS) {
      assert.equal(text.includes(stale), false, `${path} must not retain retired path: ${stale}`);
    }
  }

  const viewerSpec = readFileSync(join(REPO_ROOT, SPECS.viewer), 'utf8');
  for (const token of [
    'ui://pxs-gen/preview-card.html',
    'ui://pxs-gen/studio.html',
    'ui://pxs-gen/file-viewer.html',
    'Request redraw for this action',
    'Integrate into project',
    'Save Default Outfit',
    '[".pxsrig"]',
    'slot-overrides-io.ts',
    'cli-studio.html',
    'standalone-template.html',
    'O_NOFOLLOW',
    'CONFLICT',
  ]) {
    assert.equal(viewerSpec.includes(token), true, `viewer spec must mention ${token}`);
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
    'rig pack',
    'rig vfx-bank',
    '--out-html',
    '.antigravity-plugin/plugin.json',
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

test('release-version --apply updates package.json and plugin.json in lockstep', () => {
  const copiedFiles = [
    'scripts/release-version.ts',
    'scripts/release-packages.ts',
    'package.json',
    '.antigravity-plugin/plugin.json',
  ] as const;
  const realPkgText = readFileSync(join(REPO_ROOT, 'package.json'), 'utf8');
  const realPluginText = readFileSync(join(REPO_ROOT, '.antigravity-plugin/plugin.json'), 'utf8');
  const realPkg = JSON.parse(realPkgText) as { version: string; packageManager?: string };
  const realPlugin = JSON.parse(realPluginText) as { version: string };
  const nextVersion = realPkg.version === '9.9.9' ? '9.9.8' : '9.9.9';

  assert.equal(existsSync(join(REPO_ROOT, 'package-lock.json')), false, 'package-lock.json must be removed');
  assert.equal(existsSync(join(REPO_ROOT, 'pnpm-workspace.yaml')), true, 'pnpm-workspace.yaml must exist');
  assert.equal(existsSync(join(REPO_ROOT, 'pnpm-lock.yaml')), true, 'pnpm-lock.yaml must exist');
  assert.match(realPkg.packageManager ?? '', /^pnpm@12\./, 'packageManager must pin pnpm v12');
  const lockText = readFileSync(join(REPO_ROOT, 'pnpm-lock.yaml'), 'utf8');
  assert.equal(
    lockText.includes(realPkg.version),
    false,
    `pnpm-lock.yaml must not contain the root package version ${realPkg.version}`,
  );

  const tempRoot = mkdtempSync(join(tmpdir(), 'pxs-release-version-'));
  try {
    for (const file of copiedFiles) {
      const dest = join(tempRoot, file);
      mkdirSync(dirname(dest), { recursive: true });
      cpSync(join(REPO_ROOT, file), dest);
    }

    const result = spawnSync(
      process.execPath,
      ['scripts/release-version.ts', '--version', nextVersion, '--apply', '--json'],
      { cwd: tempRoot, encoding: 'utf8' },
    );
    assert.equal(result.status, 0, result.stderr);

    const pkg = JSON.parse(readFileSync(join(tempRoot, 'package.json'), 'utf8')) as { version: string };
    const pluginText = readFileSync(join(tempRoot, '.antigravity-plugin/plugin.json'), 'utf8');
    const plugin = JSON.parse(pluginText) as { version: string };

    assert.equal(pkg.version, nextVersion);
    assert.equal(plugin.version, nextVersion);
    assert.equal(
      pluginText,
      realPluginText.replace(`"version": "${realPlugin.version}"`, `"version": "${nextVersion}"`),
      'plugin.json must keep its formatting and every other field intact',
    );
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }

  assert.equal(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8'), realPkgText);
  assert.equal(readFileSync(join(REPO_ROOT, '.antigravity-plugin/plugin.json'), 'utf8'), realPluginText);
  const realPkgAfter = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as { version: string };
  assert.equal(realPkgAfter.version, realPlugin.version);
});

test('llms.txt and human-first READMEs resolve every local link and connect to agent references', () => {
  const llmsPath = join(REPO_ROOT, 'llms.txt');
  assert.equal(existsSync(llmsPath), true, 'llms.txt must exist at repository root');
  const llmsText = readFileSync(llmsPath, 'utf8');
  assert.equal(llmsText.startsWith('# pxs-gen\n'), true, 'llms.txt must begin with H1 "# pxs-gen"');
  assert.match(llmsText, /^> .+/m, 'llms.txt must include a blockquote summary');

  const mdLinkPattern = /\[[^\]]+\]\(([^)]+)\)/g;
  for (const match of llmsText.matchAll(mdLinkPattern)) {
    const rawTarget = match[1].trim();
    if (/^(?:https?:|mailto:|#)/.test(rawTarget)) continue;
    const target = rawTarget.split('#')[0];
    assert.equal(existsSync(join(REPO_ROOT, target)), true, `llms.txt link target must exist: ${target}`);
  }

  for (const readme of ['README.md', 'README.zh-CN.md', 'docs/README.md', 'docs/zh-CN/README.md'] as const) {
    const filePath = join(REPO_ROOT, readme);
    const fileDir = dirname(filePath);
    const text = readFileSync(filePath, 'utf8');
    if (readme === 'README.md' || readme === 'README.zh-CN.md') {
      assert.equal(text.includes('./llms.txt'), true, `${readme} must link to ./llms.txt`);
      assert.equal(text.includes('```mermaid'), false, `${readme} must not contain Mermaid diagrams`);
    } else {
      assert.equal(text.includes('llms.txt'), true, `${readme} must link to llms.txt`);
    }

    const proseText = text.replace(/```[\s\S]*?```/g, '');
    const htmlLinkPattern = /(?:href|src)="([^"]+)"/g;
    for (const match of proseText.matchAll(mdLinkPattern)) {
      const rawTarget = match[1].trim();
      if (/^(?:https?:|mailto:|#)/.test(rawTarget)) continue;
      const target = rawTarget.split('#')[0];
      assert.equal(existsSync(join(fileDir, target)), true, `${readme} link target must exist: ${target}`);
    }
    for (const match of proseText.matchAll(htmlLinkPattern)) {
      const rawTarget = match[1].trim();
      if (/^(?:https?:|mailto:|#)/.test(rawTarget)) continue;
      const target = rawTarget.split('#')[0];
      assert.equal(existsSync(join(fileDir, target)), true, `${readme} HTML attribute target must exist: ${target}`);
    }
  }
});
