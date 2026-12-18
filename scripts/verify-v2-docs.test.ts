import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TestContext } from 'node:test';

import { readFileSync } from 'node:fs';
import {
  CANONICAL_CLI_EXAMPLES,
  extractMarkdownLinks,
  extractProtocolJsonExample,
  findRemovedDocTerms,
  findStaleCliSyntax,
  shippedRenderDimensions,
  verifyAssetManifest,
  verifyDocContractClaims,
  verifyDocLinks,
  verifyDocs,
  verifyGeneratedCliReadme,
  verifyProtocolExampleText,
  verifyRenderDocClaims,
} from './verify-v2-docs.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('verify-v2-docs passes against refreshed docs, metadata, and assets', () => {
  const result = verifyDocs(REPO_ROOT);
  assert.deepEqual(result.issues, []);
  assert.equal(result.ok, true);
  assert.ok(result.checks >= 30, `expected broad checks, ran ${result.checks}`);
  assert.equal(CANONICAL_CLI_EXAMPLES.length, 12);
  const docs = ['README.md', 'README.zh-CN.md', 'docs/protocol-v2.md', 'skills/pxs-character-gen/SKILL.md', 'skills/pxs-character-export/SKILL.md', 'skills/pxs-action-create/SKILL.md'];
  for (const rel of docs) {
    const text = readFileSync(join(REPO_ROOT, rel), 'utf8');
    assert.doesNotMatch(text, /4\.9\s*\/\s*5|10\s*\/\s*10|neutral-palette/i, `${rel} drops retired blind claims`);
  }
  const protocol = readFileSync(join(REPO_ROOT, 'docs', 'protocol-v2.md'), 'utf8');
  for (const token of [
    'layers', '2.0.0', '__PXS_VIEWER_DIAGNOSTICS__', 'qa-fidelity', 'qa-viewer',
    'part.symbols', 'REQUIRED_LAYER_POSES', 'materials', 'humanoid-64-actions@2.0.0', 'pxs-action-ext-proposal/1',
  ]) {
    assert.ok(protocol.includes(token), `protocol-v2.md documents ${token}`);
  }
});

test('removed-term and link scanners catch stale claims while accepting shipped v2 docs', () => {
  for (const stale of [
    'voxel pipeline',
    '@pxs-gen/bakery',
    'pxs-gen/1.0 bundles',
    'multi-tier assets',
    '18 tools',
    'pxs-gen validate --workspace ./hero',
    'pxs-gen render --workspace ./hero --mode single --out ./x.png',
    'pxs-gen checkpoint --workspace ./hero --name aligned',
    'pxs-gen undo --workspace ./hero --id checkpoint-1',
    'docs/protocol-v1.md',
    'bake-character',
    'pxs_bake_character',
    'ember-knight',
    'PixelAlchemist',
  ]) {
    assert.ok(findRemovedDocTerms(stale).length > 0, `stale sample rejected: ${stale}`);
  }
  const clean = [
    'pxs-gen init ./my-hero --template humanoid-64',
    'pxs-gen validate ./my-hero',
    'pxs-gen simulate --workspace ./my-hero --ticks 120 --action idle',
    'starter-humanoid and examples/characters/knight/character.json',
    'pxs-gen preview --port 4173 --dist ./dist',
    'pxs-gen export ./my-hero --out ./dist/my-hero-export',
    'pxs-gen guide --out ./guides',
    'pxs-gen import ./my-hero --parts hair=./hair.png --out ./hair-delta.json',
    'pxs-gen slice ./my-hero --sheet ./wave.png --id wave --name Wave --frames 4 --out ./wave.json',
    'pxs_init pxs_validate pxs_render pxs_build pxs_checkpoint pxs_undo pxs_preview pxs_export',
  ].join('\n');
  assert.deepEqual(findRemovedDocTerms(clean), []);

  const links = extractMarkdownLinks([
    '![Hero](./docs/assets/pxs-gen-hero.png)',
    '[![Knight](./docs/assets/showcase-knight.png)](./docs/assets/showcase-knight-idle.gif)',
    '<img src="./docs/assets/showcase-mage.png" alt="Mage" />',
    '[External](https://example.com/x)',
    '[Anchor](#section)',
  ].join('\n'));
  assert.deepEqual(links, [
    './docs/assets/pxs-gen-hero.png',
    './docs/assets/showcase-knight.png',
    './docs/assets/showcase-knight-idle.gif',
    './docs/assets/showcase-mage.png',
  ]);
});

test('generated CLI readme verification rejects stale syntax and accepts canonical commands', (t: TestContext) => {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-generated-cli-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const dir = join(root, 'dist-packages', 'cli');
  mkdirSync(dir, { recursive: true });
  const path = join(dir, 'README.md');
  writeFileSync(
    path,
    [
      '# @pxs-gen/cli',
      'pxs-gen init ./my-hero --template starter-humanoid',
      'pxs-gen validate --workspace ./my-hero',
      'pxs-gen render --workspace ./my-hero --mode single --out ./preview.png',
      'pxs-gen checkpoint --workspace ./my-hero --name before-edit',
      'pxs-gen undo --workspace ./my-hero --id checkpoint-1',
    ].join('\n'),
  );
  const staleIssues = verifyGeneratedCliReadme(root);
  assert.ok(staleIssues.some((issue) => issue.includes('removed term')), staleIssues.join('\n'));
  assert.ok(staleIssues.some((issue) => issue.includes('canonical shipped commands')), staleIssues.join('\n'));
  assert.ok(findStaleCliSyntax('pxs-gen validate --workspace ./my-hero').length > 0);
  assert.ok(findStaleCliSyntax('pxs-gen preview --port 4173').length === 0);
  assert.deepEqual(findStaleCliSyntax('pxs-gen export ./x --out ./y --scale 2'), []);
  assert.ok(findStaleCliSyntax('pxs-gen export ./x --out ./y --mode inspect').length > 0);
  assert.ok(findStaleCliSyntax('pxs-gen render ./x --scale 2').length > 0);

  writeFileSync(path, ['# @pxs-gen/cli', '```bash', ...CANONICAL_CLI_EXAMPLES, '```'].join('\n'));
  assert.deepEqual(verifyGeneratedCliReadme(root), []);
});

test('protocol JSON example parses and validates, and render dimension claims match shipped output', () => {
  const protocolDoc = readFileSync(join(REPO_ROOT, 'docs', 'protocol-v2.md'), 'utf8');
  const exampleText = extractProtocolJsonExample(protocolDoc);
  assert.ok(exampleText, 'protocol doc contains a fenced JSON example');
  assert.deepEqual(verifyProtocolExampleText(exampleText), []);

  const example = JSON.parse(exampleText) as {
    actionLib: string;
    palette: { slotRamps: Record<string, string>; materials?: Record<string, string> };
    parts: { helmet: { raster: { default: { anchor: [number, number] } }; symbols?: Record<string, string>; hidesHair?: boolean } };
  };
  assert.equal(example.actionLib, '2.0.0');
  assert.ok(exampleText.includes('"helmet": "primary"'), 'example maps helmet slot ramp');
  assert.ok(protocolDoc.includes('`{ durationMs, layers }`'), 'protocol doc shows per-layer frames');
  assert.ok(example.palette.materials && example.palette.materials.metal, 'example declares a material');
  assert.ok(example.parts.helmet.symbols && example.parts.helmet.symbols['2'], 'example binds a digit symbol');
  assert.equal(example.parts.helmet.hidesHair, true);
  const oldActionLib = structuredClone(example);
  oldActionLib.actionLib = '1.0.0';
  assert.ok(
    verifyProtocolExampleText(JSON.stringify(oldActionLib)).some((issue) => issue.includes('V2_ACTIONLIB_UNSUPPORTED')),
    'protocol example rejects the retired 1.0.0 action library',
  );
  const outOfBounds = structuredClone(example);
  outOfBounds.parts.helmet.raster.default.anchor = [4, 2];
  const outOfBoundsIssues = verifyProtocolExampleText(JSON.stringify(outOfBounds));
  assert.ok(outOfBoundsIssues.some((issue) => issue.includes('V2_ANCHOR_INVALID')), outOfBoundsIssues.join('\n'));
  const missingRamp = structuredClone(example);
  delete missingRamp.palette.slotRamps.helmet;
  const missingRampIssues = verifyProtocolExampleText(JSON.stringify(missingRamp));
  assert.ok(missingRampIssues.some((issue) => issue.includes('V2_PALETTE_INVALID')), missingRampIssues.join('\n'));
  assert.ok(verifyProtocolExampleText('{ not json').some((issue) => issue.includes('malformed JSON')));

  const actual = shippedRenderDimensions();
  assert.deepEqual(actual, { width: 256, height: 256, scale: 4 });
  for (const rel of ['README.md', 'README.zh-CN.md', 'docs/protocol-v2.md']) {
    const doc = readFileSync(join(REPO_ROOT, rel), 'utf8');
    assert.deepEqual(verifyRenderDocClaims(doc, actual), [], `${rel} render dimensions match shipped output`);
  }
  assert.ok(verifyRenderDocClaims('Write one 64×64 PNG', actual).length > 0);
  assert.ok(verifyRenderDocClaims('Outputs 256×256 at scale 4', actual).length === 0);
});

test('doc contract claims reject stale checkpoint, undo and preview references', () => {
  const docs = {
    'README.md': readFileSync(join(REPO_ROOT, 'README.md'), 'utf8'),
    'README.zh-CN.md': readFileSync(join(REPO_ROOT, 'README.zh-CN.md'), 'utf8'),
    'docs/protocol-v2.md': readFileSync(join(REPO_ROOT, 'docs', 'protocol-v2.md'), 'utf8'),
    'skills/pxs-character-gen/SKILL.md': readFileSync(join(REPO_ROOT, 'skills', 'pxs-character-gen', 'SKILL.md'), 'utf8'),
  };
  assert.deepEqual(verifyDocContractClaims(docs), []);
  const staleFrames = {
    ...docs,
    'docs/protocol-v2.md': docs['docs/protocol-v2.md'].replaceAll('frames: {}', 'frames: []'),
  };
  assert.ok(verifyDocContractClaims(staleFrames).some((issue) => issue.includes('frames: {}')));
  const staleCheckpoint = {
    ...docs,
    'docs/protocol-v2.md': docs['docs/protocol-v2.md'].replaceAll('checkpoint-2', 'checkpoint-X'),
  };
  assert.ok(verifyDocContractClaims(staleCheckpoint).some((issue) => issue.includes('checkpoint-2')));
  const stalePreview = {
    ...docs,
    'skills/pxs-character-gen/SKILL.md': docs['skills/pxs-character-gen/SKILL.md'].replaceAll('RECOVERY_REQUIRED', 'RECOVERY'),
  };
  assert.ok(verifyDocContractClaims(stalePreview).some((issue) => issue.includes('RECOVERY_REQUIRED')));
  const staleUndo = {
    ...docs,
    'docs/protocol-v2.md': docs['docs/protocol-v2.md'].replace(
      'restores only the latest checkpoint',
      'restores the latest or named checkpoint',
    ),
  };
  assert.ok(verifyDocContractClaims(staleUndo).some((issue) => issue.includes('CLI undo command can select')));
  const staleUndoSelector = {
    ...docs,
    'README.md': docs['README.md'].replace('pxs-gen undo <dir>', 'pxs-gen undo <dir> --id checkpoint-1'),
  };
  assert.ok(verifyDocContractClaims(staleUndoSelector).some((issue) => issue.includes('checkpoint id selector')));
  const stalePreviewReads = {
    ...docs,
    'docs/protocol-v2.md': `${docs['docs/protocol-v2.md']}\n\`pxs_preview\` reads only \`character.json\`.\n`,
  };
  assert.ok(verifyDocContractClaims(stalePreviewReads).some((issue) => issue.includes('reads only character.json')));
});

test('missing links and tampered provenance are reported', (t: TestContext) => {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-docs-negative-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, 'README.md'), '[ok](./ok.md)\n[missing](./docs/assets/missing.png)\n');
  writeFileSync(join(root, 'ok.md'), '# ok\n');
  const linkIssues = verifyDocLinks(root, ['README.md']);
  assert.equal(linkIssues.length, 1);
  assert.match(linkIssues[0]!, /missing\.png/);

  mkdirSync(join(root, 'docs', 'assets'), { recursive: true });
  const characterIds = ['starter-humanoid', 'knight', 'mage', 'rogue', 'engineer', 'archer'];
  const bundles = characterIds.map((id) => ({
    id,
    bundle: id === 'starter-humanoid'
      ? 'fixtures/starter-humanoid/character.json'
      : `examples/characters/${id}/character.json`,
  }));
  for (const { id, bundle } of bundles) {
    const bundlePath = join(root, bundle);
    mkdirSync(dirname(bundlePath), { recursive: true });
    writeFileSync(bundlePath, `{"id":"${id}"}`);
  }
  writeFileSync(join(root, 'docs', 'assets', 'showcase-knight.png'), 'not-a-png');
  writeFileSync(join(root, 'docs', 'assets', 'showcase-knight-idle.gif'), 'not-a-gif');
  writeFileSync(join(root, 'docs', 'assets', 'pxs-gen-hero.png'), 'not-a-hero');
  const otherDigest = createHash('sha256').update('other').digest('hex');
  const manifestPath = join(root, 'docs', 'assets', 'showcase-provenance.json');
  const manifest = {
    schema: 'pxs-gen/showcase-provenance/1',
    renderer: 'scripts/render-v2-showcase.ts',
    sourceKind: 'original',
    license: 'MIT',
    characters: bundles.map(({ id, bundle }) => ({
      id,
      bundle,
      bundleSha256: otherDigest,
      png: { path: `docs/assets/showcase-${id}.png`, sha256: otherDigest, width: 256, height: 256, action: 'idle', frame: 0, scale: 4 },
      gif: { path: `docs/assets/showcase-${id}-idle.gif`, sha256: otherDigest, width: 256, height: 256, action: 'idle', frameCount: 2, delayMs: 200, scale: 4 },
    })),
    hero: { path: 'docs/assets/pxs-gen-hero.png', sha256: otherDigest, width: 1536, height: 320, scale: 4 },
  };
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  const assetIssues = verifyAssetManifest(root);
  assert.ok(assetIssues.some((issue) => /bundle hash mismatch|missing/.test(issue)), assetIssues.join('\n'));
  assert.ok(assetIssues.some((issue) => /hash mismatch/.test(issue)), assetIssues.join('\n'));
  const retired: Record<string, unknown> = { ...manifest };
  delete retired.characters;
  retired.archetypes = manifest.characters;
  writeFileSync(manifestPath, `${JSON.stringify(retired, null, 2)}\n`);
  const retiredIssues = verifyAssetManifest(root);
  assert.ok(retiredIssues.some((issue) => issue.includes('six verified characters')), retiredIssues.join('\n'));
});
