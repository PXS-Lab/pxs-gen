import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, parse, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import type { TestContext } from 'node:test';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BUILD_SCRIPT = resolve(REPO_ROOT, 'scripts/build-package.ts');
const SUBPATHS = ['protocol', 'pixel', 'runtime', 'render-canvas2d'] as const;
const V2_ASSETS = resolve(REPO_ROOT, 'packages/protocol/src/v2-assets');

function tempDir(t: TestContext): string {
  const root = mkdtempSync(join(tmpdir(), 'pxs-gen-build-package-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function runBuild(
  distDir: string | undefined,
  viewerDistDir?: string,
  cwd = REPO_ROOT,
  script = BUILD_SCRIPT,
) {
  const env = { ...process.env };
  delete env.PXS_GEN_DIST_DIR;
  delete env.PXS_GEN_VIEWER_DIST_DIR;
  if (distDir !== undefined) env.PXS_GEN_DIST_DIR = distDir;
  if (viewerDistDir !== undefined) env.PXS_GEN_VIEWER_DIST_DIR = viewerDistDir;
  return spawnSync(process.execPath, [script], { cwd, encoding: 'utf8', env });
}

function fakeCheckout(t: TestContext): { root: string; container: string } {
  const container = tempDir(t);
  // The checkout is itself named "dist" so rejection cannot rely on the basename alone.
  const root = join(container, 'dist');
  mkdirSync(join(root, 'scripts'), { recursive: true });
  copyFileSync(BUILD_SCRIPT, join(root, 'scripts', 'build-package.ts'));
  symlinkSync(join(REPO_ROOT, 'node_modules'), join(root, 'node_modules'), 'dir');
  for (const file of ['tsconfig.base.json', 'tsconfig.build.json']) {
    copyFileSync(join(REPO_ROOT, file), join(root, file));
  }
  for (const subpath of SUBPATHS) {
    const srcDir = join(root, 'packages', subpath, 'src');
    mkdirSync(srcDir, { recursive: true });
    writeFileSync(join(srcDir, 'index.ts'), `export const ${subpath.replace(/-/g, '_')} = 1;\n`);
  }
  mkdirSync(join(root, 'packages/protocol/src/v2-assets'), { recursive: true });
  writeFileSync(
    join(root, 'packages/protocol/src/v2-assets/LICENSE-MANIFEST.json'),
    '{"schema":"pxs-gen/license-manifest/1","files":{}}\n',
  );
  mkdirSync(join(root, 'packages/viewer/assets'), { recursive: true });
  writeFileSync(join(root, 'packages/viewer/assets/index.html'), '<!doctype html><title>viewer</title>\n');
  writeFileSync(join(root, 'packages/viewer/assets/app.js'), 'export const app = true;\n');
  mkdirSync(join(root, 'packages/viewer/src'), { recursive: true });
  writeFileSync(join(root, 'packages/viewer/src/index.ts'), 'export const viewerSentinel = "keep";\n');
  writeFileSync(join(root, 'package.json'), '{"name":"fake-checkout","private":true,"type":"module"}\n');
  return { root, container };
}

function runFakeBuild(root: string, distDir: string, viewerDistDir?: string) {
  return runBuild(distDir, viewerDistDir, root, join(root, 'scripts', 'build-package.ts'));
}

interface Sentinel {
  path: string;
  bytes: Buffer;
}

function sentinel(path: string): Sentinel {
  return { path, bytes: readFileSync(path) };
}

function assertSentinelsIntact(sentinels: Sentinel[], label: string): void {
  for (const entry of sentinels) {
    assert.equal(existsSync(entry.path), true, `${label}: sentinel was deleted: ${entry.path}`);
    assert.deepEqual(readFileSync(entry.path), entry.bytes, `${label}: sentinel changed: ${entry.path}`);
  }
}

test('build package rejects unsafe core dist targets on an isolated checkout without deleting source sentinels', (t: TestContext) => {
  const cases = [
    { name: 'checkout root', value: (root: string) => root },
    { name: 'relative checkout root', value: () => '.' },
    { name: 'ancestor of checkout', value: (_root: string, container: string) => container },
    { name: 'filesystem root', value: (root: string) => parse(root).root },
    { name: 'in-repo source dist path', value: (root: string) => join(root, 'packages/protocol/src/dist') },
    { name: 'viewer source package root', value: (root: string) => join(root, 'packages/viewer') },
  ];

  for (const entry of cases) {
    const { root, container } = fakeCheckout(t);
    const nestedSourceDist = join(root, 'packages/protocol/src/dist');
    mkdirSync(nestedSourceDist, { recursive: true });
    writeFileSync(join(nestedSourceDist, 'sentinel.txt'), 'nested source dist keep');
    const sentinels = [
      sentinel(join(root, 'package.json')),
      sentinel(join(root, 'packages/protocol/src/index.ts')),
      sentinel(join(root, 'packages/viewer/src/index.ts')),
      sentinel(join(nestedSourceDist, 'sentinel.txt')),
    ];

    const child = runFakeBuild(root, entry.value(root, container));
    assert.equal(child.signal, null, `${entry.name}: ${child.stderr || child.stdout}`);
    assert.equal(child.status, 1, `${entry.name}: ${child.stderr || child.stdout}`);
    assert.match(child.stderr, /unsafe PXS_GEN_DIST_DIR/, `${entry.name}: ${child.stderr}`);
    assertSentinelsIntact(sentinels, entry.name);
  }
});

test('build package rejects unsafe viewer dist targets before touching core or source sentinels', (t: TestContext) => {
  const cases = [
    { name: 'checkout root', value: (root: string) => root },
    { name: 'relative checkout root', value: () => '.' },
    { name: 'viewer source package root', value: () => 'packages/viewer' },
    { name: 'in-repo viewer source dist path', value: (root: string) => join(root, 'packages/viewer/assets/dist') },
  ];

  for (const entry of cases) {
    const { root, container } = fakeCheckout(t);
    const coreDist = join(container, 'build', 'dist');
    mkdirSync(coreDist, { recursive: true });
    const coreSentinel = join(coreDist, 'core-sentinel.txt');
    writeFileSync(coreSentinel, 'core sentinel bytes');
    const viewerSourceDist = join(root, 'packages/viewer/assets/dist');
    mkdirSync(viewerSourceDist, { recursive: true });
    writeFileSync(join(viewerSourceDist, 'sentinel.txt'), 'viewer source dist keep');
    const sentinels = [
      sentinel(coreSentinel),
      sentinel(join(root, 'package.json')),
      sentinel(join(root, 'packages/protocol/src/index.ts')),
      sentinel(join(root, 'packages/viewer/src/index.ts')),
      sentinel(join(viewerSourceDist, 'sentinel.txt')),
    ];

    const child = runFakeBuild(root, coreDist, entry.value(root));
    assert.equal(child.signal, null, `${entry.name}: ${child.stderr || child.stdout}`);
    assert.equal(child.status, 1, `${entry.name}: ${child.stderr || child.stdout}`);
    assert.match(child.stderr, /unsafe PXS_GEN_VIEWER_DIST_DIR/, `${entry.name}: ${child.stderr}`);
    assertSentinelsIntact(sentinels, entry.name);
  }
});

test('build package rejects symlinked output roots before cleanup and preserves external dist sentinels', (t: TestContext) => {
  const cases: Array<{
    name: string;
    setup: (root: string, container: string) => {
      distOverride?: string;
      viewerOverride?: string;
      error: RegExp;
      sentinels: Sentinel[];
    };
  }> = [
    {
      name: 'default dist symlink',
      setup: (root: string, container: string) => {
        const external = join(container, 'external-core', 'dist');
        mkdirSync(external, { recursive: true });
        writeFileSync(join(external, 'sentinel.txt'), 'external core dist keep');
        symlinkSync(external, join(root, 'dist'), 'dir');
        return {
          error: /unsafe PXS_GEN_DIST_DIR ".*": output directory must not be a symlink/,
          sentinels: [
            sentinel(join(external, 'sentinel.txt')),
            sentinel(join(root, 'package.json')),
            sentinel(join(root, 'packages/protocol/src/index.ts')),
          ],
        };
      },
    },
    {
      name: 'default packages/viewer/dist symlink',
      setup: (root: string, container: string) => {
        const external = join(container, 'external-viewer', 'dist');
        mkdirSync(external, { recursive: true });
        writeFileSync(join(external, 'sentinel.txt'), 'external viewer dist keep');
        const defaultCore = join(root, 'dist');
        mkdirSync(defaultCore, { recursive: true });
        writeFileSync(join(defaultCore, 'core-sentinel.txt'), 'default core dist keep');
        symlinkSync(external, join(root, 'packages/viewer/dist'), 'dir');
        return {
          error: /unsafe PXS_GEN_VIEWER_DIST_DIR ".*": output directory must not be a symlink/,
          sentinels: [
            sentinel(join(external, 'sentinel.txt')),
            sentinel(join(defaultCore, 'core-sentinel.txt')),
            sentinel(join(root, 'package.json')),
            sentinel(join(root, 'packages/protocol/src/index.ts')),
            sentinel(join(root, 'packages/viewer/src/index.ts')),
          ],
        };
      },
    },
    {
      name: 'core override symlink',
      setup: (root: string, container: string) => {
        const external = join(container, 'external-override-core', 'dist');
        mkdirSync(external, { recursive: true });
        writeFileSync(join(external, 'sentinel.txt'), 'override core dist keep');
        const linked = join(container, 'linked-core', 'dist');
        mkdirSync(dirname(linked), { recursive: true });
        symlinkSync(external, linked, 'dir');
        return {
          distOverride: linked,
          error: /unsafe PXS_GEN_DIST_DIR ".*": output directory must not be a symlink/,
          sentinels: [
            sentinel(join(external, 'sentinel.txt')),
            sentinel(join(root, 'package.json')),
            sentinel(join(root, 'packages/protocol/src/index.ts')),
          ],
        };
      },
    },
    {
      name: 'viewer override symlink',
      setup: (root: string, container: string) => {
        const external = join(container, 'external-override-viewer', 'dist');
        mkdirSync(external, { recursive: true });
        writeFileSync(join(external, 'sentinel.txt'), 'override viewer dist keep');
        const coreDist = join(container, 'build', 'dist');
        mkdirSync(coreDist, { recursive: true });
        writeFileSync(join(coreDist, 'core-sentinel.txt'), 'core dist keep');
        const linked = join(container, 'linked-viewer', 'dist');
        mkdirSync(dirname(linked), { recursive: true });
        symlinkSync(external, linked, 'dir');
        return {
          distOverride: coreDist,
          viewerOverride: linked,
          error: /unsafe PXS_GEN_VIEWER_DIST_DIR ".*": output directory must not be a symlink/,
          sentinels: [
            sentinel(join(external, 'sentinel.txt')),
            sentinel(join(coreDist, 'core-sentinel.txt')),
            sentinel(join(root, 'package.json')),
            sentinel(join(root, 'packages/viewer/src/index.ts')),
          ],
        };
      },
    },
  ];

  for (const entry of cases) {
    const { root, container } = fakeCheckout(t);
    const configured = entry.setup(root, container);
    const child = runBuild(
      configured.distOverride,
      configured.viewerOverride,
      root,
      join(root, 'scripts', 'build-package.ts'),
    );
    assert.equal(child.signal, null, `${entry.name}: ${child.stderr || child.stdout}`);
    assert.equal(child.status, 1, `${entry.name}: ${child.stderr || child.stdout}`);
    assert.match(child.stderr, configured.error, `${entry.name}: ${child.stderr}`);
    assertSentinelsIntact(configured.sentinels, entry.name);
  }
});

test('build package rejects coincident or nested core and viewer output roots before cleanup', (t: TestContext) => {
  const cases = [
    {
      name: 'coincident disposable outputs',
      core: (_root: string, container: string) => join(container, 'out', 'dist'),
      viewer: (_root: string, container: string) => join(container, 'out', 'dist'),
      marker: (_root: string, container: string) => join(container, 'out', 'dist', 'sentinel.txt'),
    },
    {
      name: 'viewer nested inside core',
      core: (_root: string, container: string) => join(container, 'out', 'dist'),
      viewer: (_root: string, container: string) => join(container, 'out', 'dist', 'nested', 'dist'),
      marker: (_root: string, container: string) => join(container, 'out', 'dist', 'sentinel.txt'),
    },
    {
      name: 'core nested inside viewer',
      core: (_root: string, container: string) => join(container, 'out', 'dist', 'nested', 'dist'),
      viewer: (_root: string, container: string) => join(container, 'out', 'dist'),
      marker: (_root: string, container: string) => join(container, 'out', 'dist', 'sentinel.txt'),
    },
    {
      name: 'coincident approved viewer output',
      core: (root: string) => join(root, 'packages/viewer/dist'),
      viewer: (root: string) => join(root, 'packages/viewer/dist'),
      marker: (root: string) => join(root, 'packages/viewer/dist', 'sentinel.txt'),
    },
  ];

  for (const entry of cases) {
    const { root, container } = fakeCheckout(t);
    const marker = entry.marker(root, container);
    mkdirSync(dirname(marker), { recursive: true });
    writeFileSync(marker, 'overlap sentinel bytes');
    const sentinels = [
      sentinel(marker),
      sentinel(join(root, 'package.json')),
      sentinel(join(root, 'packages/viewer/src/index.ts')),
    ];

    const child = runFakeBuild(root, entry.core(root, container), entry.viewer(root, container));
    assert.equal(child.signal, null, `${entry.name}: ${child.stderr || child.stdout}`);
    assert.equal(child.status, 1, `${entry.name}: ${child.stderr || child.stdout}`);
    assert.match(child.stderr, /must not coincide or be nested/, `${entry.name}: ${child.stderr}`);
    assert.match(child.stderr, /PXS_GEN_DIST_DIR/, `${entry.name}: ${child.stderr}`);
    assert.match(child.stderr, /PXS_GEN_VIEWER_DIST_DIR/, `${entry.name}: ${child.stderr}`);
    assertSentinelsIntact(sentinels, entry.name);
  }
});

test('build package emits all subpaths into a safe temporary dist override', (t: TestContext) => {
  const tempRoot = tempDir(t);
  const distDir = join(tempRoot, 'dist');
  mkdirSync(distDir);
  const stale = join(distDir, 'stale.txt');
  writeFileSync(stale, 'stale');

  const child = runBuild(distDir);
  assert.equal(child.signal, null, child.stderr || child.stdout);
  assert.equal(child.status, 0, child.stderr || child.stdout);
  assert.equal(existsSync(stale), false);
  for (const subpath of SUBPATHS) {
    assert.ok(existsSync(join(distDir, subpath, 'src/index.js')), `${subpath}/index.js missing`);
    assert.ok(existsSync(join(distDir, subpath, 'src/index.d.ts')), `${subpath}/index.d.ts missing`);
  }
});

test('build package emits a copied viewer static distribution from the same core build', (t: TestContext) => {
  const tempRoot = tempDir(t);
  const distDir = join(tempRoot, 'dist');
  const viewerDistDir = join(tempRoot, 'packages', 'viewer', 'dist');
  const child = runBuild(distDir, viewerDistDir);
  assert.equal(child.signal, null, child.stderr || child.stdout);
  assert.equal(child.status, 0, child.stderr || child.stdout);

  assert.equal(existsSync(join(viewerDistDir, 'index.html')), true);
  assert.equal(existsSync(join(viewerDistDir, 'assets/app.js')), true);
  assert.equal(existsSync(join(viewerDistDir, 'assets/measure.js')), true);
  assert.equal(existsSync(join(viewerDistDir, 'assets/index.d.ts')), false);
  for (const subpath of SUBPATHS) {
    const emitted = readFileSync(join(distDir, subpath, 'src/index.js'), 'utf8');
    const copied = readFileSync(join(viewerDistDir, 'vendor', subpath, 'src/index.js'), 'utf8');
    assert.equal(copied, emitted, `${subpath} vendor bytes match core build`);
  }
  const index = readFileSync(join(viewerDistDir, 'index.html'), 'utf8');
  assert.match(index, /\.\/vendor\/protocol\/src\/index\.js/);
});

test('build package copies protocol v2-assets provenance into dist with matching hashes', (t: TestContext) => {
  const tempRoot = tempDir(t);
  const distDir = join(tempRoot, 'dist');
  mkdirSync(distDir);
  const child = runBuild(distDir);
  assert.equal(child.signal, null, child.stderr || child.stdout);
  assert.equal(child.status, 0, child.stderr || child.stdout);

  const outDir = join(distDir, 'protocol', 'src', 'v2-assets');
  assert.equal(existsSync(outDir), true, 'protocol v2-assets provenance is emitted into dist');
  assert.deepEqual(readdirSync(outDir).sort(), readdirSync(V2_ASSETS).sort(), 'all v2-assets files are copied');

  const manifest = JSON.parse(readFileSync(join(outDir, 'LICENSE-MANIFEST.json'), 'utf8')) as {
    schema: string;
    files: Record<string, { sourceKind: string; author: string; license: string; sha256: string }>;
  };
  assert.equal(manifest.schema, 'pxs-gen/license-manifest/1');
  const entries = Object.entries(manifest.files);
  assert.ok(entries.length >= 2, 'provenance manifest covers base and action assets');
  for (const [name, meta] of entries) {
    assert.equal(meta.sourceKind, 'original', `${name} sourceKind`);
    assert.equal(meta.license, 'MIT', `${name} license`);
    assert.ok(meta.author.length > 0, `${name} author`);
    const copied = createHash('sha256').update(readFileSync(join(outDir, name))).digest('hex');
    const original = createHash('sha256').update(readFileSync(join(V2_ASSETS, name))).digest('hex');
    assert.equal(copied, original, `${name} copied hash matches source`);
    assert.equal(meta.sha256, copied, `${name} manifest hash matches copied bytes`);
  }
});
