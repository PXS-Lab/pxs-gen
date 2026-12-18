import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { findStaleCliSyntax } from '../../../scripts/verify-v2-docs.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const SHIPPED_COMMANDS = ['build', 'checkpoint', 'export', 'guide', 'import', 'init', 'preview', 'render', 'simulate', 'slice', 'undo', 'validate'];
const SHIPPED_TOOLS = [
  'pxs_build',
  'pxs_checkpoint',
  'pxs_export',
  'pxs_init',
  'pxs_preview',
  'pxs_render',
  'pxs_undo',
  'pxs_validate',
];
const SKILLS = [
  {
    path: 'skills/pxs-character-gen/SKILL.md',
    required: [
      'starter-humanoid', 'knight', 'mage', 'rogue', 'engineer', 'archer',
      'humanoid-64', 'pxs-gen/2.0', 'actionLib', '2.0.0', 'REQUIRED_LAYER_POSES',
      '__PXS_VIEWER_DIAGNOSTICS__', 'qa-fidelity', 'guide', 'import',
      'pxs-gen/prompt-template/1', 'SLOT_REGIONS',
    ],
  },
  {
    path: 'skills/pxs-character-export/SKILL.md',
    required: [
      'starter-humanoid', 'knight', 'mage', 'rogue', 'engineer', 'archer',
      'humanoid-64', 'pxs-gen/2.0', 'export', 'pxs_export', 'pxs-gen/export-manifest/1',
      'Aseprite', 'TexturePacker', 'Godot', 'ZIP', 'byte-identical',
      '__PXS_VIEWER_DIAGNOSTICS__',
    ],
  },
  {
    path: 'skills/pxs-action-create/SKILL.md',
    required: [
      'starter-humanoid', 'knight', 'mage', 'rogue', 'engineer', 'archer',
      'humanoid-64', 'pxs-gen/2.0', 'guide', 'slice', 'pxs-action-ext/2.0',
      'pxs-action-ext-proposal/1', 'SLOT_ANCHORS',
    ],
  },
] as const;
const FORBIDDEN = /pro-vanguard|bake-character|pxs_bake_character|audit-craft|render-preview|export-aseprite|import-aseprite|patch-clip|compose-motion|set-tree|upsert-part|patch-part-region|patch-part-anchor|import-png|fixtures\/templates|multi-tier|tier|pxs-gen\/1\.0|behavior tree|18 tools|BakedCharacterBank|validateBundle/i;

for (const skill of SKILLS) {
  test(`${skill.path} documents exactly the shipped command and tool sets`, () => {
    const text = readFileSync(join(REPO_ROOT, skill.path), 'utf8');
    const documentedCommands = [...new Set([...text.matchAll(/pxs-gen ([a-z][a-z-]*)/g)].map((match) => match[1]!))].sort();
    assert.deepEqual(documentedCommands, SHIPPED_COMMANDS);
    const documentedTools = [...new Set([...text.matchAll(/pxs_[a-z_]+/g)].map((match) => match[0]))].sort();
    assert.deepEqual(documentedTools, SHIPPED_TOOLS);
    for (const token of skill.required) {
      assert.ok(text.includes(token), `${skill.path} documents ${token}`);
    }
    const forbidden = FORBIDDEN.exec(text);
    assert.equal(forbidden, null, `${skill.path} retains obsolete guidance "${forbidden?.[0] ?? ''}"`);
    assert.deepEqual(findStaleCliSyntax(text), [], `${skill.path} retains stale CLI syntax`);
  });
}
