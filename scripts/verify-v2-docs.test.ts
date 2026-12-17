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
  verifyBlindDocClaims,
  verifyBlindProofFile,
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
  if (result.blindProof) {
    assert.equal(result.blindProof.meanScore, 4.9);
    assert.equal(result.blindProof.pairsDifferent, 10);
    assert.equal(result.blindProof.totalPairs, 10);
    assert.match(result.blindProof.packetSha256, /^[0-9a-f]{64}$/);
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

test('protocol JSON example parses and validates, and render dimension claims match shipped output', () => {
  const protocolDoc = readFileSync(join(REPO_ROOT, 'docs', 'protocol-v2.md'), 'utf8');
  const exampleText = extractProtocolJsonExample(protocolDoc);
  assert.ok(exampleText, 'protocol doc contains a fenced JSON example');
  assert.deepEqual(verifyProtocolExampleText(exampleText), []);

  const example = JSON.parse(exampleText) as {
    palette: { slotRamps: Record<string, string> };
    parts: { helmet: { raster: { default: { anchor: [number, number] } } } };
  };
  assert.ok(exampleText.includes('"helmet": "primary"'), 'example maps helmet slot ramp');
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

test('blind proof validation checks mean, pairs, packet hash and doc contract claims', (t: TestContext) => {
  const dir = mkdtempSync(join(tmpdir(), 'pxs-gen-blind-proof-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const packetDir = join(dir, 'blind-pack-neutral');
  mkdirSync(packetDir, { recursive: true });
  const sheetBytes = ['A', 'B', 'C', 'D', 'E'].map((letter) => Buffer.from(`neutral-sheet-${letter}`));
  ['A.png', 'B.png', 'C.png', 'D.png', 'E.png'].forEach((name, index) => {
    writeFileSync(join(packetDir, name), sheetBytes[index]!);
  });
  const packetSha256 = createHash('sha256').update(Buffer.concat(sheetBytes)).digest('hex');
  const scores = [5, 5, 5, 5, 5, 4, 5, 5, 5, 5];
  const pairs = scores.map((score, index) => ({
    a: 'ABCDE'[index % 5]!,
    b: 'ABCDE'[(index + 1) % 5]!,
    score,
  }));
  const proofPath = join(dir, 'convergence-proof.json');
  const mappingPath = join(dir, 'blind-mapping-neutral.json');
  const writeMapping = (): void => {
    writeFileSync(mappingPath, JSON.stringify({
      schema: 'pxs-gen/blind-mapping/2',
      variant: 'neutral-3',
      packetDir: 'blind-pack-neutral',
      packetSha256,
    }));
  };
  const writeProof = (overrides: Record<string, unknown> = {}): void => {
    writeFileSync(proofPath, JSON.stringify({
      schema: 'pxs-gen/convergence-proof/1',
      blind: {
        packetSha256,
        meanScore: 4.9,
        pairsDifferent: 10,
        totalPairs: 10,
        pairs,
        ...overrides,
      },
    }));
  };
  writeMapping();
  writeProof();
  const summary = verifyBlindProofFile(proofPath);
  assert.deepEqual(summary.issues, []);
  assert.equal(summary.meanScore, 4.9);
  assert.equal(summary.pairsDifferent, 10);
  assert.equal(summary.totalPairs, 10);
  assert.equal(summary.packetSha256, packetSha256);

  writeProof({ meanScore: 4.8 });
  assert.ok(verifyBlindProofFile(proofPath).issues.some((issue) => issue.includes('meanScore')));
  writeProof({ pairsDifferent: 9 });
  assert.ok(verifyBlindProofFile(proofPath).issues.some((issue) => issue.includes('pairsDifferent')));
  writeProof({ packetSha256: '0'.repeat(64) });
  assert.ok(verifyBlindProofFile(proofPath).issues.some((issue) => issue.includes('no blind mapping file matches')));
  writeProof();
  writeFileSync(join(packetDir, 'A.png'), Buffer.from('tampered-sheet'));
  assert.ok(verifyBlindProofFile(proofPath).issues.some((issue) => issue.includes('packet SHA-256 mismatch')));
  writeFileSync(join(packetDir, 'A.png'), sheetBytes[0]!);

  const docs = {
    'README.md': readFileSync(join(REPO_ROOT, 'README.md'), 'utf8'),
    'README.zh-CN.md': readFileSync(join(REPO_ROOT, 'README.zh-CN.md'), 'utf8'),
    'docs/protocol-v2.md': readFileSync(join(REPO_ROOT, 'docs', 'protocol-v2.md'), 'utf8'),
    'skills/pxs-character-gen/SKILL.md': readFileSync(join(REPO_ROOT, 'skills', 'pxs-character-gen', 'SKILL.md'), 'utf8'),
  };
  const expected = { meanScore: 4.9, pairsDifferent: 10, totalPairs: 10 };
  assert.deepEqual(verifyBlindDocClaims(docs, expected), []);
  assert.deepEqual(verifyDocContractClaims(docs), []);
  const staleMean = { ...docs, 'README.md': docs['README.md'].replaceAll('`4.9/5`', '`4.8/5`') };
  assert.ok(verifyBlindDocClaims(staleMean, expected).some((issue) => issue.includes('4.8/5') || issue.includes('does not match')));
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
