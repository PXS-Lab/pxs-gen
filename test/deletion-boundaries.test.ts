import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const RETAINED_PACKAGES = [
  'cli',
  'mcp',
  'pixel',
  'protocol',
  'render-canvas2d',
  'runtime',
  'viewer',
  'workspace',
] as const;
const DELETED_PACKAGES = [
  'bakery',
  'craft',
  'matter',
  'render-pixi',
  'voxel',
  'voxel-fixture',
] as const;
const CORE_PACKAGES = ['protocol', 'pixel', 'runtime', 'render-canvas2d'] as const;
// Plan-owner budget revisions D30/D31/D32/D33: CP2 visual fix wave V1-V3, visual-QC
// clarifications, visual-proof blocker fixes, visual-QC F-005/F-006 and PR #55 reviewed-bot
// round 1 may-fix clarifications measured packages/*/src TypeScript LOC at 13,183 after the
// slot-region, ownership, face-window, hidesHair, body-slot --fit pixel-center fit, outer-slot
// alignment fallback, in-region protected-joint clearing after overflow counting,
// fringe/speckle cleanup, dark-first bucketing, bounded weighted-quantile ramp, subset-tone
// pose mapping and up-front character-id length validation changes, superseding D29/D30/D31/D32.
// D34 records the CP3 pxs-gen-2.0-skills-action-create action prompt/guide, mask/layered
// slicer and open-pose proposal writer at 15,130 packages/*/src TypeScript LOC, superseding D33.
// D35 records the CP3 QC1 fix round (realpath/alias output guards, harmonic F1 scoring,
// deterministic --colors quantization, union-coverage residuals and layered sample RGB)
// at 15,481 packages/*/src TypeScript LOC, superseding D34.
// D36 records the CP3 QC1 re-review fix round (prior-proposal ownership checks,
// implicit-default guard deferral and recovery assertion restoration) at 15,556
// packages/*/src TypeScript LOC, superseding D35.
// D37 records the CP3 QC1 re-review follow-up (stale prior-listed sample
// reconciliation and non-regular destination refusal) at 15,573 packages/*/src
// TypeScript LOC, superseding D36.
// PR #56 reviewed-bot round 1 records remaining-target harmonic raw F1
// (adds targetCount and call-site count) at 15,581 packages/*/src TS LOC,
// superseding D37.
// D38/D39 record spatial prior-support raw F1, full selected-silhouette coverage
// union and restored 0.3 raw hidden threshold at 15,617 packages/*/src TS LOC,
// superseding the PR #56 ceiling.
const LOC_CEILING = 15_617;

const DELETED_PATHS = [
  ...DELETED_PACKAGES.map((name) => `packages/${name}`),
  ...[48, 72, 128, 256].map((tier) => `fixtures/templates/pro-vanguard-${tier}`),
  ...[
    'ember-knight-48',
    'moss-ranger-72',
    'astral-mage-128',
    'lantern-warden-256',
  ].map((name) => `examples/characters/${name}`),
  'scripts/aesthetic-poc',
  'scripts/render-showcase.ts',
  'scripts/render-showcase-gifs.ts',
  'scripts/verify-skill-showcase.ts',
  'scripts/verify-skill-showcase.test.ts',
  'docs/protocol-v1.md',
  ...[48, 72, 128, 256].map((tier) => `packages/workspace/test/pro-templates-${tier}.test.ts`),
  'packages/workspace/test/craft.test.ts',
];

const RETAINED_SURFACES = [
  ...RETAINED_PACKAGES.map((name) => `packages/${name}/src`),
  'fixtures/starter-humanoid',
  'fixtures/shared-character.ts',
  'examples/starter-humanoid',
  'examples/react/src',
  'examples/vue/src',
];

const REMOVED_IDENTIFIER_PATTERN =
  /@pxs-gen\/(?:voxel|voxel-fixture|bakery|craft|matter|render-pixi)\b|\b(?:voxel|voxel-fixture|bakery|craft|matter|pixi|pixi\.js)\b|pro-vanguard|aesthetic-poc|render-showcase|verify-skill-showcase|vox-3d|pxs\.pbr|pxs\.rig3d|pxs\.matter|multi-tier|\b(?:from\s+|import\()\s*['"](?:three|pixi\.js)(?:\/|['"])/i;

const DOC_SURFACES = [
  'README.md',
  'README.zh-CN.md',
  'skills/pxs-character-gen/SKILL.md',
  'skills/pxs-character-export/SKILL.md',
  'skills/pxs-action-create/SKILL.md',
  '.agents/specs/README.md',
  '.agents/specs/architecture/skill-and-starter-pack.md',
  '.agents/specs/architecture/behavior-tree-and-simulator.md',
  '.agents/specs/architecture/character-bank.md',
  '.agents/specs/architecture/character-protocol.md',
  '.agents/specs/architecture/viewer.md',
  '.agents/specs/architecture/character-workspace-and-tools.md',
  '.agents/specs/architecture/procedural-aesthetic-studio.md',
  '.agents/specs/architecture/optional-extension-packages.md',
] as const;

const REMOVED_DOC_PATTERN =
  /pro-vanguard|docs\/protocol-v1\.md|ember-knight|moss-ranger|astral-mage|lantern-warden|fixtures\/(?:templates|character-bank|behavior-tree)|packages\/(?:voxel|voxel-fixture|bakery|craft|matter|render-pixi)\b|@pxs-gen\/(?:voxel|voxel-fixture|bakery|craft|matter|render-pixi)\b|showcase-(?:tiers|ember|moss|astral|lantern|concept)|\b(?:upsert-part|patch-part-region|patch-part-anchor|patch-clip|import-png|set-tree|compose-motion|bake-character|audit-craft|render-preview|export-aseprite|import-aseprite)\b|\bpxs_(?:workspace_open|upsert_part|patch_part_region|patch_part_anchor|patch_clip|import_png|set_tree|compose_motion|bake_character|audit_craft|simulate|render_preview|export_aseprite|import_aseprite)\b|pxs-gen\/1\.0|\b18 (?:MCP )?tools\b|\b(?:behavior tree|BehaviorTree|BakedCharacterBank|validateBundle|freeze-report)\b/i;

const SHIPPED_CLI_COMMANDS = ['init', 'validate', 'simulate', 'render', 'build', 'checkpoint', 'undo', 'preview', 'export', 'guide', 'import', 'slice'] as const;

function walkFiles(path: string): string[] {
  if (!existsSync(path)) return [];
  if (statSync(path).isFile()) return [path];
  const out: string[] = [];
  for (const entry of readdirSync(path, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = join(path, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

function importSpecifiers(file: string): Array<{ specifier: string; line: number }> {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const found: Array<{ specifier: string; line: number }> = [];
  const push = (specifier: string, node: ts.Node): void => {
    found.push({
      specifier,
      line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
    });
  };
  const visit = (node: ts.Node): void => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteralLike(node.moduleSpecifier)
    ) {
      push(node.moduleSpecifier.text, node);
    } else if (ts.isCallExpression(node) && node.arguments.length > 0) {
      const first = node.arguments[0];
      if (
        ts.isStringLiteralLike(first) &&
        (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
          (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
      ) {
        push(first.text, node);
      }
    } else if (
      ts.isImportEqualsDeclaration(node) &&
      ts.isExternalModuleReference(node.moduleReference) &&
      ts.isStringLiteralLike(node.moduleReference.expression)
    ) {
      push(node.moduleReference.expression.text, node);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

function lineCount(file: string): number {
  const text = readFileSync(file, 'utf8');
  let count = 0;
  for (let index = 0; index < text.length; index += 1) {
    if (text.charCodeAt(index) === 10) count += 1;
  }
  return count;
}

test('non-core packages, multi-tier assets, showcase scripts and obsolete docs are absent', () => {
  for (const path of DELETED_PATHS) {
    assert.equal(existsSync(join(REPO_ROOT, path)), false, `${path} must be deleted`);
  }
  assert.equal(existsSync(join(REPO_ROOT, 'schemas')), false, 'obsolete schemas directory must be absent');
  assert.equal(existsSync(join(REPO_ROOT, 'specs')), false, 'obsolete specs directory must be absent');

  const assets = readdirSync(join(REPO_ROOT, 'docs', 'assets')).sort();
  const legacyAssets = assets.filter(
    (name) => name.startsWith('sample-') || /^showcase-(?:tiers|ember|moss|astral|lantern|concept)/.test(name),
  );
  assert.deepEqual(legacyAssets, [], 'legacy showcase/sample assets must be deleted');
  assert.ok(assets.includes('pxs-gen-hero.png'), 'retained hero asset remains');

  for (const name of RETAINED_PACKAGES) {
    const files = walkFiles(join(REPO_ROOT, 'packages', name, 'src'));
    assert.ok(files.length > 0, `retained package ${name} still has source files`);
  }
  for (const path of [
    'fixtures/starter-humanoid/character.json',
    'fixtures/shared-character.ts',
    'examples/starter-humanoid/main.js',
    'examples/react/src/main.tsx',
    'examples/vue/src/main.ts',
  ]) {
    assert.equal(existsSync(join(REPO_ROOT, path)), true, `retained path ${path} exists`);
  }
});

test('root workspace, lockfile, config and manifests reference only retained packages', () => {
  const packageDirs = readdirSync(join(REPO_ROOT, 'packages'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  assert.deepEqual(packageDirs, [...RETAINED_PACKAGES].sort());

  const rootManifest = readJson<{
    exports: Record<string, unknown>;
    workspaces: string[];
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
    scripts?: Record<string, string>;
  }>(join(REPO_ROOT, 'package.json'));
  assert.deepEqual(rootManifest.workspaces, ['packages/*']);
  assert.deepEqual(Object.keys(rootManifest.exports).sort(), CORE_PACKAGES.map((name) => `./${name}`).sort());
  assert.deepEqual(rootManifest.dependencies ?? {}, {});
  assert.deepEqual(Object.keys(rootManifest.devDependencies ?? {}).sort(), ['@types/node', 'typescript']);
  for (const [name, command] of Object.entries(rootManifest.scripts ?? {})) {
    assert.doesNotMatch(
      command,
      /voxel|voxel-fixture|bakery|craft|matter|render-pixi|pro-vanguard|aesthetic-poc|showcase/i,
      `root script ${name} references removed scope`,
    );
  }
  assert.equal(rootManifest.scripts?.['freeze-report'], undefined);

  const buildConfig = readJson<{ include: string[] }>(join(REPO_ROOT, 'tsconfig.build.json'));
  assert.deepEqual(buildConfig.include, CORE_PACKAGES.map((name) => `packages/${name}/src/**/*.ts`));
  const baseConfig = readJson<{ compilerOptions?: { paths?: Record<string, unknown> } }>(
    join(REPO_ROOT, 'tsconfig.base.json'),
  );
  assert.equal(baseConfig.compilerOptions?.paths, undefined);

  const lock = readJson<{
    packages: Record<
      string,
      {
        name?: string;
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
        workspaces?: string[];
      }
    >;
  }>(join(REPO_ROOT, 'package-lock.json'));
  assert.deepEqual(lock.packages['']?.workspaces, ['packages/*']);
  assert.deepEqual(Object.keys(lock.packages['']?.dependencies ?? {}), []);
  for (const [key, entry] of Object.entries(lock.packages)) {
    const deleted = DELETED_PACKAGES.find(
      (name) => key === `packages/${name}` || key === `node_modules/@pxs-gen/${name}`,
    );
    assert.equal(deleted, undefined, `lockfile retains removed package ${key}`);
    assert.ok(
      !entry.name || !DELETED_PACKAGES.some((name) => entry.name === `@pxs-gen/${name}`),
      `lockfile entry ${key} names a removed package`,
    );
    for (const [dependency, version] of Object.entries({ ...entry.dependencies, ...entry.devDependencies })) {
      assert.ok(
        !DELETED_PACKAGES.some((name) => dependency === `@pxs-gen/${name}`),
        `lockfile ${key} depends on removed package ${dependency}@${version}`,
      );
      assert.ok(
        !['three', 'pixi.js', '@types/three'].includes(dependency),
        `lockfile ${key} retains removed external dependency ${dependency}`,
      );
    }
  }
  const workspaceLockNames = Object.keys(lock.packages)
    .filter((key) => key.startsWith('packages/'))
    .map((key) => key.slice('packages/'.length))
    .sort();
  assert.deepEqual(workspaceLockNames, [...RETAINED_PACKAGES].sort());

  for (const name of RETAINED_PACKAGES) {
    const manifest = readJson<{
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    }>(join(REPO_ROOT, 'packages', name, 'package.json'));
    for (const dependency of Object.keys({ ...manifest.dependencies, ...manifest.devDependencies })) {
      assert.ok(dependency.startsWith('@pxs-gen/'), `${name} manifest depends on non-workspace ${dependency}`);
      assert.ok(
        RETAINED_PACKAGES.includes(dependency.slice('@pxs-gen/'.length) as (typeof RETAINED_PACKAGES)[number]),
        `${name} manifest references removed package ${dependency}`,
      );
    }
  }
});

test('retained runtime and build surfaces contain no removed identifiers and keep resolving imports', () => {
  const files = RETAINED_SURFACES.flatMap((path) => walkFiles(join(REPO_ROOT, path)));
  assert.ok(files.length > 0, 'retained surfaces were scanned');
  const perPackage = new Map<string, number>();
  for (const file of files) {
    const rel = relative(REPO_ROOT, file);
    const text = readFileSync(file, 'utf8');
    const match = REMOVED_IDENTIFIER_PATTERN.exec(text);
    assert.equal(match, null, `${rel} retains removed identifier "${match?.[0] ?? ''}"`);
    if (rel.startsWith('packages/') && rel.includes('/src/') && rel.endsWith('.ts')) {
      const pkg = rel.split('/')[1]!;
      perPackage.set(pkg, (perPackage.get(pkg) ?? 0) + 1);
    }
  }
  for (const name of RETAINED_PACKAGES) {
    assert.ok((perPackage.get(name) ?? 0) > 0, `${name} has TypeScript source files scanned for imports`);
  }

  const resolvedSpecifiers = new Set<string>();
  let importCount = 0;
  for (const name of RETAINED_PACKAGES) {
    for (const file of walkFiles(join(REPO_ROOT, 'packages', name, 'src'))) {
      if (!file.endsWith('.ts')) continue;
      for (const { specifier, line } of importSpecifiers(file)) {
        importCount += 1;
        if (specifier.startsWith('@pxs-gen/')) {
          const target = specifier.slice('@pxs-gen/'.length);
          assert.ok(
            RETAINED_PACKAGES.includes(target as (typeof RETAINED_PACKAGES)[number]),
            `${relative(REPO_ROOT, file)}:${line} imports removed package ${specifier}`,
          );
          resolvedSpecifiers.add(specifier);
          continue;
        }
        if (specifier.startsWith('node:')) continue;
        assert.ok(specifier.startsWith('.'), `${relative(REPO_ROOT, file)}:${line} imports external ${specifier}`);
        const base = resolve(dirname(file), specifier);
        const candidates = [base, `${base}.ts`, `${base}.tsx`, `${base}.js`, join(base, 'index.ts')];
        assert.ok(
          candidates.some((candidate) => existsSync(candidate)),
          `${relative(REPO_ROOT, file)}:${line} unresolved relative import ${specifier}`,
        );
      }
    }
  }
  assert.ok(importCount > 0, 'retained source imports were scanned');
  for (const required of ['@pxs-gen/protocol', '@pxs-gen/pixel', '@pxs-gen/runtime', '@pxs-gen/workspace']) {
    assert.ok(resolvedSpecifiers.has(required), `retained imports include ${required}`);
  }
});

test('retained packages/*/src TypeScript LOC stays within the convergence ceiling', () => {
  const files = RETAINED_PACKAGES.flatMap((name) =>
    walkFiles(join(REPO_ROOT, 'packages', name, 'src')).filter((file) => file.endsWith('.ts')),
  );
  assert.ok(files.length > 0, 'retained source files were measured');
  const total = files.reduce((sum, file) => sum + lineCount(file), 0);
  assert.ok(total > 0, 'retained source LOC measurement is non-vacuous');
  assert.ok(total <= LOC_CEILING, `packages/*/src LOC ${total} exceeds ${LOC_CEILING}`);
});

test('README, Skill and affected specs reference only retained templates, commands and links', () => {
  const files = DOC_SURFACES.map((rel) => ({ rel, text: readFileSync(join(REPO_ROOT, rel), 'utf8') }));
  assert.ok(files.length > 0, 'documentation surfaces were scanned');
  assert.ok(files.every(({ text }) => text.length > 0), 'documentation surfaces are non-empty');
  for (const sample of [
    'pro-vanguard-128',
    'docs/protocol-v1.md',
    'examples/characters/ember-knight-48',
    'examples/characters/moss-ranger-72',
    'examples/characters/astral-mage-128',
    'examples/characters/lantern-warden-256',
    'fixtures/character-bank.ts',
    'bake-character',
    'pxs_bake_character',
    'pxs-gen/1.0',
  ]) {
    assert.ok(REMOVED_DOC_PATTERN.test(sample), `removed-doc matcher catches ${sample}`);
  }
  for (const sample of [
    'examples/characters/knight/',
    'examples/characters/mage/',
    'examples/characters/rogue/',
    'examples/characters/engineer/',
    'examples/characters/archer/',
  ]) {
    assert.equal(REMOVED_DOC_PATTERN.test(sample), false, `new archetype path ${sample} is not rejected`);
  }
  for (const { rel, text } of files) {
    const match = REMOVED_DOC_PATTERN.exec(text);
    assert.equal(match, null, `${rel} retains removed template/fixture/protocol guidance "${match?.[0] ?? ''}"`);
  }
  for (const rel of ['README.md', 'README.zh-CN.md', 'skills/pxs-character-gen/SKILL.md', 'skills/pxs-character-export/SKILL.md', 'skills/pxs-action-create/SKILL.md'] as const) {
    const text = files.find((entry) => entry.rel === rel)?.text ?? '';
    assert.match(text, /starter-humanoid/, `${rel} documents the sole built-in template`);
    for (const command of SHIPPED_CLI_COMMANDS) {
      assert.match(
        text,
        new RegExp('(?:^|[\\s`|])' + command + '(?:[\\s`|]|$)', 'm'),
        `${rel} documents shipped command ${command}`,
      );
    }
  }
});
