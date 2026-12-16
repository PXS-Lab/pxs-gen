import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { loadRegistries, validateSkillDocument } from './verify-skill-showcase.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CLI_BIN = join(REPO_ROOT, 'packages/cli/src/bin.ts');
const SKILL_PATH = join(REPO_ROOT, 'skills/pxs-character-gen/SKILL.md');
const EXAMPLES_ROOT = join(REPO_ROOT, 'examples/characters');
const EXAMPLES = ['ember-knight-48', 'moss-ranger-72', 'astral-mage-128', 'lantern-warden-256'] as const;

function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function listFiles(root: string, relative = ''): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(join(root, relative), { withFileTypes: true })) {
    if (entry.name === '.pxs-gen') continue;
    const path = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...listFiles(root, path));
    else if (entry.isFile()) out.push(path);
  }
  return out.sort();
}

function runCli<T>(args: readonly string[]): T {
  const child = spawnSync(process.execPath, [CLI_BIN, ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
  assert.equal(child.status, 0, child.stderr || child.stdout);
  return JSON.parse(child.stdout) as T;
}

test('SKILL.md documents only existing CLI commands/flags and MCP tools and removes retired wording', () => {
  const skill = readFileSync(SKILL_PATH, 'utf8');
  const registries = loadRegistries(REPO_ROOT);
  const result = validateSkillDocument(skill, registries);
  assert.deepEqual(result.failures, []);
  for (const command of ['init', 'import-png', 'bake-character', 'compose-motion', 'validate', 'simulate', 'audit-craft', 'render-preview', 'checkpoint', 'build', 'export-aseprite']) {
    assert.ok(result.documentedCommands.some((entry) => entry.command === command), `missing documented CLI command ${command}`);
  }
  for (const tool of ['pxs_import_png', 'pxs_bake_character', 'pxs_compose_motion', 'pxs_validate', 'pxs_simulate', 'pxs_audit_craft', 'pxs_render_preview', 'pxs_checkpoint', 'pxs_build', 'pxs_export_aseprite']) {
    assert.ok(result.documentedMcpTools.includes(tool), `missing documented MCP tool ${tool}`);
  }
  for (const heading of ['## Step 1', '## Step 2', '## Step 3', '## Step 4', '## Step 5', '## Step 6']) {
    assert.ok(skill.includes(heading), `missing ${heading}`);
  }
  assert.match(skill, /starter-humanoid[^\n]*legacy 16×16 template/i);
});

test('skill validator rejects retired wording, unknown commands, unknown flags and unknown MCP tools', () => {
  const skill = readFileSync(SKILL_PATH, 'utf8');
  const registries = loadRegistries(REPO_ROOT);
  const cases: Array<{ label: string; mutated: string; failure: RegExp }> = [
    { label: 'face-guard flag', mutated: `${skill}\npxs-gen validate --face-guard semantic\n`, failure: /retired wording.*face-guard/i },
    { label: 'template-only rule', mutated: `${skill}\nThe template-only rule applies.\n`, failure: /retired wording.*template-only/i },
    { label: 'unknown command', mutated: `${skill}\npxs-gen validate-everything --workspace <dir>\n`, failure: /unknown CLI command "validate-everything"/ },
    { label: 'unknown flag', mutated: `${skill}\npxs-gen validate --bogus --workspace <dir>\n`, failure: /unknown flag "--bogus" for CLI command "validate"/ },
    { label: 'unknown MCP tool', mutated: `${skill}\nUse \`pxs_unknown_tool\`.\n`, failure: /unknown MCP tool "pxs_unknown_tool"/ },
    { label: 'unknown MCP option', mutated: `${skill}\nUse \`pxs_validate { workspace, bogusOption: true }\`.\n`, failure: /unknown option "bogusOption" for MCP tool "pxs_validate"/ },
  ];
  for (const { label, mutated, failure } of cases) {
    const result = validateSkillDocument(mutated, registries);
    assert.ok(result.failures.some((entry) => failure.test(entry)), `${label}: ${result.failures.join('; ')}`);
  }
});

test('showcase character workspaces carry matching MIT manifests, valid bundles, and deterministic build output', () => {
  for (const id of EXAMPLES) {
    const exampleDir = join(EXAMPLES_ROOT, id);
    assert.ok(existsSync(join(exampleDir, 'character.json')), `${id}/character.json exists`);
    assert.ok(existsSync(join(exampleDir, 'bt.json')), `${id}/bt.json exists`);
    assert.ok(existsSync(join(exampleDir, 'parts/body.json')), `${id}/parts/body.json exists`);
    assert.ok(existsSync(join(exampleDir, 'parts/emblem.json')), `${id}/parts/emblem.json exists`);
    const committedBundlePath = join(exampleDir, 'dist/character.source.json');
    assert.ok(existsSync(committedBundlePath), `${id}/dist/character.source.json exists`);

    const manifest = JSON.parse(readFileSync(join(exampleDir, 'LICENSE-MANIFEST.json'), 'utf8')) as {
      schema: string;
      packId: string;
      license: string;
      provenance: string;
      files: Array<{ path: string; source: string; license: string; sha256: string }>;
    };
    assert.equal(manifest.schema, 'pxs-gen/license-manifest/1');
    assert.equal(manifest.packId, id);
    assert.equal(manifest.license, 'MIT');
    assert.equal(manifest.provenance, 'fresh');
    const actualFiles = listFiles(exampleDir).filter((path) => path !== 'LICENSE-MANIFEST.json');
    assert.deepEqual(manifest.files.map(({ path }) => path).sort(), actualFiles, `${id} manifest file list matches disk`);
    for (const entry of manifest.files) {
      assert.equal(entry.source, 'fresh');
      assert.equal(entry.license, 'MIT');
      assert.equal(sha256(readFileSync(join(exampleDir, entry.path))), entry.sha256, `${id}/${entry.path} sha256 matches`);
    }

    const tempRoot = mkdtempSync(join(tmpdir(), `pxs-example-check-${id}-`));
    try {
      const workspaceCopy = join(tempRoot, 'workspace');
      cpSync(exampleDir, workspaceCopy, {
        recursive: true,
        filter: (src) => !src.split('/').includes('.pxs-gen'),
      });
      const validated = runCli<{ ok: boolean; craft?: { passed: boolean } }>([
        'validate', '--workspace', workspaceCopy, '--strict', '--craft',
      ]);
      assert.equal(validated.ok, true, `${id} strict validate ok`);
      assert.equal(validated.craft?.passed, true, `${id} craft audit passed`);

      const simulated = runCli<{ tickCount: number; stats: { rejectedIntents: number; duplicateTriggers: number } }>([
        'simulate', '--workspace', workspaceCopy, '--ticks', '60', '--seed', '42', '--strict',
      ]);
      assert.equal(simulated.tickCount, 60);
      assert.equal(simulated.stats.rejectedIntents, 0);
      assert.equal(simulated.stats.duplicateTriggers, 0);

      const buildOut = join(tempRoot, 'build-out');
      runCli(['build', '--workspace', workspaceCopy, '--out', buildOut]);
      assert.equal(
        sha256(readFileSync(join(buildOut, 'character.source.json'))),
        sha256(readFileSync(committedBundlePath)),
        `${id}/dist/character.source.json matches build output byte-for-byte`,
      );
    } finally {
      rmSync(tempRoot, { recursive: true, force: true });
    }
  }
});
