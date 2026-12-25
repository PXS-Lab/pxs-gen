import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

const DOC_PAGES = [
  'README.md',
  'getting-started.md',
  'antigravity-plugin.md',
  'integration.md',
  'character-studio.md',
  'runtime-api.md',
  'cli-reference.md',
  'catalog.md',
  'architecture.md',
] as const;

const EN_DOCS = DOC_PAGES.map((name) => `docs/${name}`);
const ZH_DOCS = DOC_PAGES.map((name) => `docs/zh-CN/${name}`);
const ALL_DIATAXIS_DOCS = [...EN_DOCS, ...ZH_DOCS];
const ALL_LINK_CHECKED_DOCS = [
  'README.md',
  'README.zh-CN.md',
  '.antigravity-plugin/README.md',
  ...ALL_DIATAXIS_DOCS,
] as const;

const RETIRED_TERMS = [
  'NB3-Rig',
  'Live2D-style',
  'pxs-gen/2.0',
  'pxs-action-ext/2.0',
  'humanoid-64',
  'actionLib',
  'starter-humanoid',
] as const;

function stripFencedCodeBlocks(markdown: string): string {
  return markdown.replace(/```[\s\S]*?```/g, '').replace(/~~~[\s\S]*?~~~/g, '');
}

function isExternalOrAnchor(target: string): boolean {
  return (
    target.length === 0
    || target.startsWith('#')
    || target.startsWith('http://')
    || target.startsWith('https://')
    || target.startsWith('mailto:')
  );
}

function extractRelativeTargets(markdown: string): string[] {
  const cleaned = stripFencedCodeBlocks(markdown);
  const targets: string[] = [];

  for (const match of cleaned.matchAll(/!?\[[^\]]*\]\(([^)]+)\)/g)) {
    const raw = match[1]?.trim().split(/\s+/)[0] ?? '';
    const unwrapped = raw.startsWith('<') && raw.endsWith('>') ? raw.slice(1, -1) : raw;
    if (!isExternalOrAnchor(unwrapped)) targets.push(unwrapped);
  }

  for (const match of cleaned.matchAll(/href\s*=\s*"([^"]+)"/gi)) {
    const raw = match[1]?.trim() ?? '';
    if (!isExternalOrAnchor(raw)) targets.push(raw);
  }

  return targets;
}

test('all 9 English and 9 Chinese Diátaxis docs exist', () => {
  for (const relPath of ALL_DIATAXIS_DOCS) {
    assert.equal(existsSync(join(REPO_ROOT, relPath)), true, `missing doc: ${relPath}`);
  }
});

test('all 18 Diátaxis docs omit hardcoded 0.1.0 versions', () => {
  for (const relPath of ALL_DIATAXIS_DOCS) {
    const text = readFileSync(join(REPO_ROOT, relPath), 'utf8');
    assert.equal(
      /0\.1\.0(?:-rc\.\d+)?/.test(text),
      false,
      `${relPath} must not hardcode a 0.1.0 version`,
    );
  }
});

test('all 18 Diátaxis docs omit retired terms', () => {
  for (const relPath of ALL_DIATAXIS_DOCS) {
    const text = readFileSync(join(REPO_ROOT, relPath), 'utf8');
    for (const term of RETIRED_TERMS) {
      assert.equal(text.includes(term), false, `${relPath} must not mention ${term}`);
    }
  }
});

test('all relative markdown links, image links, and HTML hrefs resolve on disk', () => {
  for (const relPath of ALL_LINK_CHECKED_DOCS) {
    const absPath = join(REPO_ROOT, relPath);
    const text = readFileSync(absPath, 'utf8');
    const targets = extractRelativeTargets(text);
    for (const target of targets) {
      const pathOnly = target.split('#')[0]?.split('?')[0] ?? '';
      if (pathOnly.length === 0) continue;
      const resolved = resolve(dirname(absPath), pathOnly);
      assert.equal(
        existsSync(resolved),
        true,
        `${relPath}: broken relative link "${target}" (resolved to ${resolved})`,
      );
    }
  }
});
