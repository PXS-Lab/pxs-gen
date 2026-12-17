import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TestContext } from 'node:test';

import {
  CANONICAL_CLI_EXAMPLES,
  extractMarkdownLinks,
  findRemovedDocTerms,
  findStaleCliSyntax,
  verifyAssetManifest,
  verifyDocLinks,
  verifyDocs,
  verifyGeneratedCliReadme,
} from './verify-v2-docs.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('verify-v2-docs passes against refreshed docs, metadata, and assets', () => {
  const result = verifyDocs(REPO_ROOT);
  assert.deepEqual(result.issues, []);
  assert.equal(result.ok, true);
  assert.ok(result.checks >= 30, `expected broad checks, ran ${result.checks}`);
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
    'pxs_init pxs_validate pxs_render pxs_build pxs_checkpoint pxs_undo pxs_preview',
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

  writeFileSync(path, ['# @pxs-gen/cli', '```bash', ...CANONICAL_CLI_EXAMPLES, '```'].join('\n'));
  assert.deepEqual(verifyGeneratedCliReadme(root), []);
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
  mkdirSync(join(root, 'examples', 'characters', 'knight'), { recursive: true });
  writeFileSync(join(root, 'examples', 'characters', 'knight', 'character.json'), '{"id":"knight"}');
  writeFileSync(join(root, 'docs', 'assets', 'showcase-knight.png'), 'not-a-png');
  writeFileSync(join(root, 'docs', 'assets', 'showcase-knight-idle.gif'), 'not-a-gif');
  writeFileSync(join(root, 'docs', 'assets', 'pxs-gen-hero.png'), 'not-a-hero');
  const otherDigest = createHash('sha256').update('other').digest('hex');
  const archetypeIds = ['knight', 'mage', 'rogue', 'engineer', 'archer'];
  writeFileSync(
    join(root, 'docs', 'assets', 'showcase-provenance.json'),
    `${JSON.stringify({
      schema: 'pxs-gen/showcase-provenance/1',
      renderer: 'scripts/render-v2-showcase.ts',
      sourceKind: 'original',
      license: 'MIT',
      archetypes: archetypeIds.map((id) => ({
        id,
        bundle: `examples/characters/${id}/character.json`,
        bundleSha256: otherDigest,
        png: { path: `docs/assets/showcase-${id}.png`, sha256: otherDigest, width: 256, height: 256, action: 'idle', frame: 0, scale: 4 },
        gif: { path: `docs/assets/showcase-${id}-idle.gif`, sha256: otherDigest, width: 256, height: 256, action: 'idle', frameCount: 2, delayMs: 200, scale: 4 },
      })),
      hero: { path: 'docs/assets/pxs-gen-hero.png', sha256: otherDigest, width: 1280, height: 320, scale: 4 },
    }, null, 2)}\n`,
  );
  const assetIssues = verifyAssetManifest(root);
  assert.ok(assetIssues.some((issue) => /bundle hash mismatch|missing/.test(issue)), assetIssues.join('\n'));
  assert.ok(assetIssues.some((issue) => /hash mismatch/.test(issue)), assetIssues.join('\n'));
});
