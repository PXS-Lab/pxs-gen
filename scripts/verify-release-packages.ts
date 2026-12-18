/**
 * Packs and installs all three publishable packages (pxs-gen + @pxs-gen/{cli,mcp})
 * into an isolated temporary consumer directory and verifies protocol provenance,
 * CLI v2 commands, static Viewer, MCP eight-tool stdio server, DOM-free core imports,
 * companion bundle shape, and strict NodeNext types.
 */

import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { request as httpRequest } from 'node:http';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, parse, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

import { PUBLIC_PACKAGES } from './release-packages.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const EXPECTED_PACKAGE_NAMES = ['pxs-gen', '@pxs-gen/cli', '@pxs-gen/mcp'];
const CORE_SUBPATHS = ['protocol', 'pixel', 'runtime', 'render-canvas2d'] as const;
const MCP_TOOLS = [
  'pxs_init',
  'pxs_validate',
  'pxs_render',
  'pxs_build',
  'pxs_checkpoint',
  'pxs_undo',
  'pxs_preview',
  'pxs_export',
] as const;
const CLI_COMMANDS = ['init', 'validate', 'simulate', 'render', 'build', 'checkpoint', 'undo', 'preview', 'export', 'guide', 'import', 'slice'] as const;
const VIEWER_ASSETS = [
  'app.js',
  'compare.js',
  'deck.js',
  'diagnostics.js',
  'guides.js',
  'index.html',
  'loaders.js',
  'measure.js',
  'showcase.js',
  'slots.js',
  'styles.css',
] as const;
const MAPPED_BROWSER_SPECIFIERS: Record<string, true> = {
  'pxs-gen/protocol': true,
  'pxs-gen/pixel': true,
  'pxs-gen/runtime': true,
  'pxs-gen/render-canvas2d': true,
  '@pxs-gen/protocol': true,
  '@pxs-gen/pixel': true,
  '@pxs-gen/runtime': true,
  '@pxs-gen/render-canvas2d': true,
};
const V2_ASSETS_DIR = 'dist/protocol/src/v2-assets';
const PACKAGES_DIR_OVERRIDE = process.env.PXS_GEN_PACKAGES_DIR;
const PACKAGES_OUT_ROOT = PACKAGES_DIR_OVERRIDE ? resolve(PACKAGES_DIR_OVERRIDE) : join(REPO_ROOT, 'dist-packages');
if (PACKAGES_DIR_OVERRIDE) {
  const repoRelative = relative(PACKAGES_OUT_ROOT, REPO_ROOT);
  const containsRepo = repoRelative === ''
    || (repoRelative !== '..' && !repoRelative.startsWith(`..${sep}`) && !isAbsolute(repoRelative));
  if (
    PACKAGES_OUT_ROOT === parse(PACKAGES_OUT_ROOT).root ||
    containsRepo ||
    basename(PACKAGES_OUT_ROOT) !== 'dist-packages'
  ) {
    throw new Error(
      `unsafe PXS_GEN_PACKAGES_DIR "${PACKAGES_OUT_ROOT}": choose a directory named "dist-packages" that is not the filesystem root, repository root, or an ancestor of the repository`,
    );
  }
}

function fail(message: string): never {
  throw new Error(message);
}

function run(command: string, args: readonly string[], cwd: string, input?: string): string {
  const child = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    input,
    maxBuffer: 32 * 1024 * 1024,
  });
  if (child.status !== 0) {
    fail(`${command} ${args.join(' ')} failed (${String(child.status)}):\n${child.stderr}\n${child.stdout}`);
  }
  return child.stdout;
}

function isWithin(parent: string, child: string): boolean {
  const rel = relative(parent, child);
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel));
}

function collectEmittedFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectEmittedFiles(full));
    else if (entry.name.endsWith('.js') || entry.name.endsWith('.d.ts')) out.push(full);
  }
  return out.sort();
}

function assertCleanSpecifiers(distDir: string, browserRoots: readonly string[] = []): void {
  for (const file of collectEmittedFiles(distDir)) {
    const browserRoot = browserRoots.find((root) => isWithin(root, file));
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    const visit = (node: ts.Node): void => {
      let specifier: string | null = null;
      if (
        (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
        node.moduleSpecifier &&
        ts.isStringLiteralLike(node.moduleSpecifier)
      ) {
        specifier = node.moduleSpecifier.text;
      } else if (ts.isCallExpression(node) && node.arguments.length > 0) {
        const first = node.arguments[0];
        if (
          ts.isStringLiteralLike(first) &&
          (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
            (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
        ) {
          specifier = first.text;
        }
      } else if (
        ts.isImportTypeNode(node) &&
        ts.isLiteralTypeNode(node.argument) &&
        ts.isStringLiteralLike(node.argument.literal)
      ) {
        specifier = node.argument.literal.text;
      }
      if (specifier !== null) {
        if (browserRoot) {
          if (specifier.startsWith('.')) {
            if (/^\.[^'"\n]*\.ts$/.test(specifier)) {
              fail(`${file} retains relative .ts specifier "${specifier}"`);
            }
            if (!isWithin(browserRoot, resolve(dirname(file), specifier))) {
              fail(`${file} relative browser specifier escapes ${browserRoot}: "${specifier}"`);
            }
          } else if (MAPPED_BROWSER_SPECIFIERS[specifier] !== true) {
            fail(`${file} uses unmapped browser specifier "${specifier}"`);
          }
        } else {
          if (specifier.startsWith('@pxs-gen/')) {
            fail(`${file} retains workspace specifier "${specifier}"`);
          }
          if (/^\.[^'"\n]*\.ts$/.test(specifier)) {
            fail(`${file} retains relative .ts specifier "${specifier}"`);
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
}

function relativeFiles(root: string): string[] {
  const out: string[] = [];
  const walk = (dir: string, prefix: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(join(dir, entry.name), rel);
      else out.push(rel);
    }
  };
  walk(root, '');
  return out.sort();
}

function fileHash(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function assertTreeMatches(
  label: string,
  actualRoot: string,
  expectedRoot: string,
  filterExpected: (rel: string) => boolean = () => true,
): void {
  for (const root of [actualRoot, expectedRoot]) {
    if (!existsSync(root)) fail(`${label}: missing directory ${root}`);
  }
  const actualFiles = relativeFiles(actualRoot);
  const expectedFiles = relativeFiles(expectedRoot).filter(filterExpected);
  if (JSON.stringify(actualFiles) !== JSON.stringify(expectedFiles)) {
    fail(`${label} file set differs: ${JSON.stringify(actualFiles)} != ${JSON.stringify(expectedFiles)}`);
  }
  for (const rel of expectedFiles) {
    const actualDigest = fileHash(join(actualRoot, rel));
    const expectedDigest = fileHash(join(expectedRoot, rel));
    if (actualDigest !== expectedDigest) {
      fail(`${label} bytes differ for ${rel}: ${actualDigest} !== ${expectedDigest}`);
    }
  }
}

function assertBrowserImportMap(htmlPath: string): void {
  const match = /<script\s+type="importmap">\s*([\s\S]*?)\s*<\/script>/.exec(readFileSync(htmlPath, 'utf8'));
  if (!match) fail(`${htmlPath} missing importmap`);
  const importMap = JSON.parse(match[1]!) as { imports?: Record<string, unknown> };
  const imports = importMap.imports ?? {};
  const keys = Object.keys(imports).sort();
  const expectedKeys = Object.keys(MAPPED_BROWSER_SPECIFIERS).sort();
  if (JSON.stringify(keys) !== JSON.stringify(expectedKeys)) {
    fail(`${htmlPath} importmap keys ${JSON.stringify(keys)} != mapped core subpaths`);
  }
  for (const name of CORE_SUBPATHS) {
    const expectedValue = `./vendor/${name}/src/index.js`;
    for (const prefix of ['pxs-gen', '@pxs-gen']) {
      const specifier = `${prefix}/${name}`;
      if (imports[specifier] !== expectedValue) {
        fail(`${htmlPath} importmap ${specifier} must map to ${expectedValue}`);
      }
    }
  }
}

function assertFileMatches(label: string, actualFile: string, expectedFile: string): void {
  for (const file of [actualFile, expectedFile]) {
    if (!existsSync(file)) fail(`${label}: missing file ${file}`);
  }
  const actualDigest = fileHash(actualFile);
  const expectedDigest = fileHash(expectedFile);
  if (actualDigest !== expectedDigest) {
    fail(`${label} bytes differ: ${actualDigest} !== ${expectedDigest}`);
  }
}

function distRoots(tarList: readonly string[], prefix: string): string[] {
  const roots = new Set<string>();
  for (const path of tarList) {
    if (!path.startsWith(prefix)) continue;
    const root = path.slice(prefix.length).split('/')[0];
    if (root) roots.add(root);
  }
  return [...roots].sort();
}

function verifyProvenance(tarball: string, tarList: readonly string[], workDir: string): Record<string, string> {
  const manifestPath = `${V2_ASSETS_DIR}/LICENSE-MANIFEST.json`;
  const manifestText = run('tar', ['-xOf', tarball, `package/${manifestPath}`], workDir);
  const manifest = JSON.parse(manifestText) as {
    schema?: string;
    files?: Record<string, { sourceKind?: string; author?: string; license?: string; sha256?: string }>;
  };
  if (manifest.schema !== 'pxs-gen/license-manifest/1') {
    fail(`unexpected protocol provenance schema: ${String(manifest.schema)}`);
  }
  const entries = Object.entries(manifest.files ?? {});
  if (entries.length === 0) fail('protocol provenance manifest lists no files');
  const expectedFiles = [
    manifestPath,
    ...entries.map(([name]) => `${V2_ASSETS_DIR}/${name}`),
  ].sort();
  const actualFiles = tarList
    .filter((path) => path.startsWith(`package/${V2_ASSETS_DIR}/`) && !path.endsWith('/'))
    .map((path) => path.slice('package/'.length))
    .sort();
  if (JSON.stringify(actualFiles) !== JSON.stringify(expectedFiles)) {
    fail(`packed protocol provenance files mismatch: ${JSON.stringify(actualFiles)}`);
  }

  const hashes: Record<string, string> = {};
  for (const [name, meta] of entries) {
    if (!/^[a-z0-9][a-z0-9.-]*\.json$/.test(name)) fail(`invalid provenance asset name "${name}"`);
    if (meta.sourceKind !== 'original' || meta.license !== 'MIT' || !meta.author) {
      fail(`provenance metadata incomplete for ${name}: ${JSON.stringify(meta)}`);
    }
    const content = run('tar', ['-xOf', tarball, `package/${V2_ASSETS_DIR}/${name}`], workDir);
    const digest = createHash('sha256').update(content, 'utf8').digest('hex');
    if (digest !== meta.sha256) {
      fail(`provenance hash mismatch for ${name}: ${digest} !== ${String(meta.sha256)}`);
    }
    hashes[name] = digest;
  }
  return hashes;
}

function requestPreviewPath(port: number, path: string): Promise<{ status: number; body: string }> {
  return new Promise((resolveRequest, rejectRequest) => {
    const request = httpRequest(
      { host: '127.0.0.1', port, path, method: 'GET', headers: { host: `127.0.0.1:${port}` } },
      (response) => {
        let body = '';
        response.setEncoding('utf8');
        response.on('data', (chunk: string) => { body += chunk; });
        response.on('end', () => resolveRequest({ status: response.statusCode ?? 0, body }));
      },
    );
    request.on('error', rejectRequest);
    request.end();
  });
}

function verifyStaticViewer(cliBin: string, consumerDir: string, previewArgs: readonly string[]): Promise<void> {
  return new Promise((resolvePreview, rejectPreview) => {
    const child = spawn(cliBin, previewArgs, {
      cwd: consumerDir,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let started = false;
    let settled = false;

    const shutdown = (error?: Error): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const finish = (): void => {
        if (error) rejectPreview(error);
        else resolvePreview();
      };
      if (child.exitCode === null && child.signalCode === null) {
        child.once('exit', finish);
        child.kill('SIGTERM');
      } else {
        finish();
      }
    };
    const timer = setTimeout(() => {
      shutdown(new Error(`static viewer preview timed out; stdout=${stdout} stderr=${stderr}`));
    }, 30_000);

    child.on('error', (error) => shutdown(error));
    child.stderr.on('data', (chunk: Buffer) => { stderr += chunk.toString(); });
    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString();
      if (started) return;
      const firstLine = stdout.split('\n')[0]?.trim() ?? '';
      if (!/^http:\/\/127\.0\.0\.1:\d+\/$/.test(firstLine)) return;
      started = true;
      void (async () => {
        try {
          const port = Number(new URL(firstLine).port);
          const page = await requestPreviewPath(port, '/');
          if (page.status !== 200 || !page.body.includes('pxs-gen Viewer')) {
            fail(`static viewer / returned ${page.status}`);
          }
          const app = await requestPreviewPath(port, '/assets/app.js');
          if (app.status !== 200 || app.body.length === 0) {
            fail(`static viewer /assets/app.js returned ${app.status}`);
          }
          const vendor = await requestPreviewPath(port, '/vendor/protocol/src/index.js');
          if (vendor.status !== 200 || vendor.body.length === 0) {
            fail(`static viewer /vendor/protocol/src/index.js returned ${vendor.status}`);
          }
          shutdown();
        } catch (error) {
          shutdown(error instanceof Error ? error : new Error(String(error)));
        }
      })();
    });
  });
}

async function main(): Promise<void> {
  const rootManifest = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as {
    version: string;
  };

  const viewerAssetsDir = join(REPO_ROOT, 'packages', 'viewer', 'assets');
  const viewerDistDir = join(REPO_ROOT, 'packages', 'viewer', 'dist');
  assertCleanSpecifiers(join(REPO_ROOT, 'dist'));
  if (!existsSync(viewerDistDir)) {
    fail(`missing Viewer static distribution at ${viewerDistDir}; run "npm run build" first`);
  }
  assertCleanSpecifiers(viewerDistDir, [join(viewerDistDir, 'assets'), join(viewerDistDir, 'vendor')]);
  for (const pkg of PUBLIC_PACKAGES) {
    if (pkg.isRoot) continue;
    const stageDir = join(PACKAGES_OUT_ROOT, pkg.id);
    const pkgDist = join(stageDir, 'dist');
    if (!existsSync(pkgDist)) {
      fail(`missing staged build for ${pkg.name} at ${pkgDist}; run "npm run build:packages" first`);
    }
    assertCleanSpecifiers(
      pkgDist,
      pkg.id === 'cli' ? [join(pkgDist, 'viewer', 'assets'), join(pkgDist, 'viewer', 'vendor')] : [],
    );
    const sourceManifest = JSON.parse(
      readFileSync(join(REPO_ROOT, 'packages', pkg.id, 'package.json'), 'utf8'),
    ) as { description?: string; keywords?: string[] };
    const manifest = JSON.parse(readFileSync(join(stageDir, 'package.json'), 'utf8')) as {
      name?: string;
      description?: string;
      keywords?: string[];
      dependencies?: Record<string, string>;
    };
    if (manifest.name !== pkg.name) fail(`staged package name ${String(manifest.name)} != ${pkg.name}`);
    if (manifest.description !== sourceManifest.description) {
      fail(`staged ${pkg.name} manifest description does not match source`);
    }
    if (JSON.stringify(manifest.keywords) !== JSON.stringify(sourceManifest.keywords)) {
      fail(`staged ${pkg.name} manifest keywords do not match source`);
    }
    if (JSON.stringify(Object.keys(manifest.dependencies ?? {})) !== JSON.stringify(['pxs-gen'])) {
      fail(`${pkg.name} must depend only on pxs-gen: ${JSON.stringify(manifest.dependencies)}`);
    }
    const expectedRoots = pkg.id === 'cli' ? ['cli', 'viewer', 'workspace'] : ['mcp', 'workspace'];
    const actualRoots = readdirSync(pkgDist, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    if (JSON.stringify(actualRoots) !== JSON.stringify([...expectedRoots].sort())) {
      fail(`${pkg.name} staged dist roots ${JSON.stringify(actualRoots)} != ${JSON.stringify(expectedRoots)}`);
    }
  }

  const viewerSourceAssets = readdirSync(viewerAssetsDir)
    .filter((name) => !name.endsWith('.d.ts'))
    .sort();
  if (JSON.stringify(viewerSourceAssets) !== JSON.stringify([...VIEWER_ASSETS].sort())) {
    fail(`unexpected Viewer assets: ${JSON.stringify(viewerSourceAssets)}`);
  }
  assertTreeMatches(
    'Viewer dist assets vs source',
    join(viewerDistDir, 'assets'),
    viewerAssetsDir,
    (rel) => !rel.endsWith('.d.ts'),
  );
  assertFileMatches(
    'Viewer dist index.html vs source',
    join(viewerDistDir, 'index.html'),
    join(viewerAssetsDir, 'index.html'),
  );
  assertBrowserImportMap(join(viewerDistDir, 'index.html'));
  const viewerVendorDir = join(viewerDistDir, 'vendor');
  if (!existsSync(viewerVendorDir)) fail(`missing Viewer dist vendor at ${viewerVendorDir}`);
  const viewerVendorEntries = readdirSync(viewerVendorDir, { withFileTypes: true });
  const viewerVendorRoots = viewerVendorEntries.map((entry) => entry.name).sort();
  if (JSON.stringify(viewerVendorRoots) !== JSON.stringify([...CORE_SUBPATHS].sort())) {
    fail(`Viewer dist vendor roots ${JSON.stringify(viewerVendorRoots)} != four core subpaths`);
  }
  if (viewerVendorEntries.some((entry) => !entry.isDirectory())) {
    fail('Viewer dist vendor contains non-directory entries');
  }
  for (const vendor of CORE_SUBPATHS) {
    assertTreeMatches(
      `Viewer dist vendor/${vendor} vs core dist`,
      join(viewerVendorDir, vendor),
      join(REPO_ROOT, 'dist', vendor),
    );
  }
  const stagedCliViewerDir = join(PACKAGES_OUT_ROOT, 'cli', 'dist', 'viewer');
  assertTreeMatches(
    'staged CLI Viewer assets',
    join(stagedCliViewerDir, 'assets'),
    join(viewerDistDir, 'assets'),
  );
  assertFileMatches(
    'staged CLI Viewer index.html',
    join(stagedCliViewerDir, 'index.html'),
    join(viewerDistDir, 'index.html'),
  );
  assertTreeMatches(
    'staged CLI Viewer vendor',
    join(stagedCliViewerDir, 'vendor'),
    join(viewerDistDir, 'vendor'),
  );
  for (const viewerModule of ['index.js', 'server.js', 'static-server.js']) {
    if (!existsSync(join(stagedCliViewerDir, 'src', viewerModule))) {
      fail(`staged CLI Viewer missing server module ${viewerModule}`);
    }
  }

  const cliReadme = readFileSync(join(PACKAGES_OUT_ROOT, 'cli', 'README.md'), 'utf8');
  for (const command of CLI_COMMANDS) {
    if (!cliReadme.includes(`pxs-gen ${command}`)) fail(`generated CLI readme missing pxs-gen ${command}`);
  }
  if (/--(?:craft)|behavior-tree/i.test(cliReadme)) {
    fail('generated CLI readme retains stale command claims');
  }
  const previewLine = cliReadme.split('\n').map((line) => line.trim()).find((line) => line.startsWith('pxs-gen preview'));
  if (!previewLine) fail('generated CLI readme missing preview example');
  const previewTokens = previewLine.split(/\s+/);
  if (previewTokens[0] !== 'pxs-gen' || previewTokens[1] !== 'preview') {
    fail(`generated CLI readme preview example malformed: ${previewLine}`);
  }
  if (previewTokens.includes('--dist')) {
    fail('generated CLI readme preview example must use the default installed runtime dist');
  }
  for (const token of previewTokens.slice(2)) {
    if (!/^(?:--port|\d+)$/.test(token)) fail(`generated CLI readme preview uses unsupported token: ${token}`);
  }
  const previewArgs = previewTokens.slice(1);
  const portIndex = previewArgs.indexOf('--port');
  if (portIndex !== -1) {
    if (portIndex + 1 >= previewArgs.length) fail('generated CLI readme preview --port is missing a value');
    previewArgs[portIndex + 1] = '0';
  }

  const mcpReadme = readFileSync(join(PACKAGES_OUT_ROOT, 'mcp', 'README.md'), 'utf8');
  if (!/eight/i.test(mcpReadme)) fail('generated MCP readme must describe eight tools');
  for (const toolName of MCP_TOOLS) {
    if (!mcpReadme.includes(toolName)) fail(`generated MCP readme missing ${toolName}`);
  }

  const workDir = mkdtempSync(join(tmpdir(), 'pxs-gen-release-verify-'));
  try {
    const packDir = join(workDir, 'pack');
    const consumerDir = join(workDir, 'consumer');
    const heroDir = join(workDir, 'hero');
    const heroDist = join(workDir, 'hero-dist');
    mkdirSync(packDir, { recursive: true });
    mkdirSync(consumerDir, { recursive: true });

    const tarballs: Array<{ name: string; version: string; path: string; size: number }> = [];
    for (const pkg of PUBLIC_PACKAGES) {
      const pkgDir = pkg.isRoot ? resolve(REPO_ROOT, pkg.dir) : join(PACKAGES_OUT_ROOT, pkg.id);
      const packOut = JSON.parse(
        run('npm', ['pack', '--json', '--pack-destination', packDir], pkgDir),
      ) as Array<{ filename: string; name: string; version: string; size: number }>;
      if (packOut.length !== 1) fail(`expected 1 tarball for ${pkg.name}, got ${packOut.length}`);
      tarballs.push({
        name: packOut[0].name,
        version: packOut[0].version,
        path: join(packDir, packOut[0].filename),
        size: packOut[0].size,
      });
    }
    const packedNames = tarballs.map((tarball) => tarball.name).sort();
    if (JSON.stringify(packedNames) !== JSON.stringify([...EXPECTED_PACKAGE_NAMES].sort())) {
      fail(`expected exactly three release packages, got ${JSON.stringify(packedNames)}`);
    }
    const tgzFiles = readdirSync(packDir).filter((name) => name.endsWith('.tgz'));
    if (tgzFiles.length !== 3) fail(`expected exactly three tarballs in pack dir, got ${tgzFiles.length}`);

    for (const tarball of tarballs) {
      const pkg = PUBLIC_PACKAGES.find((entry) => entry.name === tarball.name);
      if (!pkg) fail(`unexpected tarball package name ${tarball.name}`);
      const sourceManifest = JSON.parse(
        readFileSync(pkg.isRoot ? join(REPO_ROOT, 'package.json') : join(REPO_ROOT, 'packages', pkg.id, 'package.json'), 'utf8'),
      ) as { description?: string; keywords?: string[] };
      const packedManifest = JSON.parse(
        run('tar', ['-xOf', tarball.path, 'package/package.json'], workDir),
      ) as { description?: string; keywords?: string[] };
      if (packedManifest.description !== sourceManifest.description) {
        fail(`tarball ${pkg.name} manifest description does not match source`);
      }
      if (JSON.stringify(packedManifest.keywords) !== JSON.stringify(sourceManifest.keywords)) {
        fail(`tarball ${pkg.name} manifest keywords do not match source`);
      }
    }

    const rootTarball = tarballs.find((tarball) => tarball.name === 'pxs-gen');
    const cliTarball = tarballs.find((tarball) => tarball.name === '@pxs-gen/cli');
    const mcpTarball = tarballs.find((tarball) => tarball.name === '@pxs-gen/mcp');
    if (!rootTarball || !cliTarball || !mcpTarball) fail('missing expected release tarball');

    const rootTarList = run('tar', ['-tzf', rootTarball.path], workDir).trim().split('\n');
    const rootDistRoots = distRoots(rootTarList, 'package/dist/');
    if (JSON.stringify(rootDistRoots) !== JSON.stringify([...CORE_SUBPATHS].sort())) {
      fail(`pxs-gen tarball dist roots ${JSON.stringify(rootDistRoots)} != four core subpaths`);
    }
    const provenance = verifyProvenance(rootTarball.path, rootTarList, workDir);

    const cliTarList = run('tar', ['-tzf', cliTarball.path], workDir).trim().split('\n');
    const cliDistRoots = distRoots(cliTarList, 'package/dist/');
    if (JSON.stringify(cliDistRoots) !== JSON.stringify(['cli', 'viewer', 'workspace'])) {
      fail(`@pxs-gen/cli tarball dist roots ${JSON.stringify(cliDistRoots)} != workspace/viewer/cli`);
    }
    for (const asset of VIEWER_ASSETS) {
      if (!cliTarList.includes(`package/dist/viewer/assets/${asset}`)) {
        fail(`@pxs-gen/cli tarball missing static Viewer asset ${asset}`);
      }
    }
    for (const required of [
      'package/dist/cli/src/index.js',
      'package/dist/viewer/index.html',
      'package/dist/viewer/src/index.js',
      'package/dist/viewer/src/server.js',
      'package/dist/viewer/src/static-server.js',
      'package/dist/viewer/vendor/protocol/src/index.js',
      'package/dist/viewer/vendor/pixel/src/index.js',
      'package/dist/viewer/vendor/runtime/src/index.js',
      'package/dist/viewer/vendor/render-canvas2d/src/index.js',
      'package/templates/starter-humanoid/character.json',
    ]) {
      if (!cliTarList.includes(required)) fail(`@pxs-gen/cli tarball missing ${required}`);
    }
    const cliExtractDir = join(workDir, 'cli-tarball');
    mkdirSync(cliExtractDir, { recursive: true });
    run('tar', ['-xzf', cliTarball.path, '-C', cliExtractDir], workDir);
    const tarballViewerDir = join(cliExtractDir, 'package', 'dist', 'viewer');
    assertTreeMatches(
      'tarball CLI Viewer assets vs staged',
      join(tarballViewerDir, 'assets'),
      join(stagedCliViewerDir, 'assets'),
    );
    assertFileMatches(
      'tarball CLI Viewer index.html vs staged',
      join(tarballViewerDir, 'index.html'),
      join(stagedCliViewerDir, 'index.html'),
    );
    assertTreeMatches(
      'tarball CLI Viewer vendor vs staged',
      join(tarballViewerDir, 'vendor'),
      join(stagedCliViewerDir, 'vendor'),
    );
    const cliTarballReadme = run('tar', ['-xOf', cliTarball.path, 'package/README.md'], workDir);
    for (const command of CLI_COMMANDS) {
      if (!cliTarballReadme.includes(`pxs-gen ${command}`)) fail(`packed CLI readme missing pxs-gen ${command}`);
    }
    const packedPreviewLine = cliTarballReadme
      .split('\n')
      .map((line) => line.trim())
      .find((line) => line.startsWith('pxs-gen preview'));
    if (!packedPreviewLine || packedPreviewLine.includes('--dist')) {
      fail('packed CLI readme preview example must use the default installed runtime dist');
    }

    const mcpTarList = run('tar', ['-tzf', mcpTarball.path], workDir).trim().split('\n');
    const mcpDistRoots = distRoots(mcpTarList, 'package/dist/');
    if (JSON.stringify(mcpDistRoots) !== JSON.stringify(['mcp', 'workspace'])) {
      fail(`@pxs-gen/mcp tarball dist roots ${JSON.stringify(mcpDistRoots)} != workspace/mcp`);
    }
    if (!mcpTarList.includes('package/dist/mcp/src/index.js')) {
      fail('@pxs-gen/mcp tarball missing dist/mcp/src/index.js');
    }

    writeFileSync(
      join(consumerDir, 'package.json'),
      JSON.stringify({ name: 'release-consumer', private: true, type: 'module' }, null, 2),
    );
    run(
      'npm',
      [
        'install',
        '--offline',
        '--omit=peer',
        '--no-audit',
        '--no-fund',
        '--ignore-scripts',
        '--legacy-peer-deps',
        ...tarballs.map((tarball) => tarball.path),
      ],
      consumerDir,
    );

    const consumerNodeModules = join(consumerDir, 'node_modules');
    const consumerReal = realpathSync(consumerDir);
    for (const dep of ['@types/node']) {
      const src = join(REPO_ROOT, 'node_modules', dep);
      const dst = join(consumerNodeModules, dep);
      mkdirSync(dirname(dst), { recursive: true });
      if (!existsSync(dst)) symlinkSync(src, dst, 'dir');
    }

    const installedRootManifest = JSON.parse(
      readFileSync(join(consumerNodeModules, 'pxs-gen', 'package.json'), 'utf8'),
    ) as { dependencies?: Record<string, string>; exports?: Record<string, unknown> };
    if (installedRootManifest.dependencies && Object.keys(installedRootManifest.dependencies).length > 0) {
      fail('installed pxs-gen package declares third-party dependencies');
    }
    if (
      JSON.stringify(Object.keys(installedRootManifest.exports ?? {}).sort()) !==
      JSON.stringify(CORE_SUBPATHS.map((name) => `./${name}`).sort())
    ) {
      fail(`installed pxs-gen exports must be four subpaths: ${JSON.stringify(installedRootManifest.exports)}`);
    }

    // 1. CLI binary smoke: all retained v2 workspace commands and build outputs.
    const cliBin = join(consumerNodeModules, '.bin', 'pxs-gen');
    run(cliBin, ['init', heroDir, '--template', 'humanoid-64'], consumerDir);
    const validateResult = JSON.parse(
      run(cliBin, ['validate', heroDir], consumerDir),
    ) as { ok?: boolean; issues?: unknown[] };
    if (validateResult.ok !== true || !Array.isArray(validateResult.issues) || validateResult.issues.length !== 0) {
      fail(`installed CLI validate failed: ${JSON.stringify(validateResult)}`);
    }
    const simulateResult = JSON.parse(
      run(cliBin, ['simulate', '--bundle', join(heroDir, 'character.json'), '--ticks', '30'], consumerDir),
    ) as { actionId?: string; ticks?: number; samples?: unknown[] };
    if (simulateResult.actionId !== 'idle' || simulateResult.ticks !== 30 || simulateResult.samples?.length !== 30) {
      fail(`installed CLI simulate failed: ${JSON.stringify(simulateResult)}`);
    }
    const renderPng = join(workDir, 'render.png');
    const renderManifest = JSON.parse(
      run(cliBin, ['render', heroDir, '--action', 'idle', '--frame', '0', '--out', renderPng], consumerDir),
    ) as { schema?: string; mode?: string };
    if (renderManifest.schema !== 'pxs-gen/spatial-manifest/2.0' || renderManifest.mode !== 'single' || !existsSync(renderPng)) {
      fail(`installed CLI render failed: ${JSON.stringify(renderManifest)}`);
    }
    run(cliBin, ['build', heroDir, '--out', heroDist], consumerDir);
    const builtSource = join(heroDist, 'character.json');
    const builtFile = join(heroDist, 'character.build.json');
    if (!existsSync(builtSource) || !existsSync(builtFile)) {
      fail(`installed CLI build missed expected outputs in ${heroDist}`);
    }
    const buildArtifact = JSON.parse(readFileSync(builtFile, 'utf8')) as { schema?: string; canvas?: number };
    if (buildArtifact.schema !== 'pxs-gen/build/2.0' || buildArtifact.canvas !== 64) {
      fail(`installed CLI build artifact invalid: ${JSON.stringify(buildArtifact)}`);
    }
    const checkpoint = JSON.parse(
      run(cliBin, ['checkpoint', heroDir, '--message', 'release-check'], consumerDir),
    ) as { id?: string; name?: string; revision?: number };
    if (checkpoint.id !== 'checkpoint-2' || checkpoint.name !== 'release-check' || checkpoint.revision !== 2) {
      fail(`installed CLI checkpoint failed: ${JSON.stringify(checkpoint)}`);
    }
    const undone = JSON.parse(
      run(cliBin, ['undo', heroDir], consumerDir),
    ) as { revision?: number; result?: { restored?: { id?: string } } };
    if (undone.revision !== 3 || undone.result?.restored?.id !== 'checkpoint-2') {
      fail(`installed CLI undo failed: ${JSON.stringify(undone)}`);
    }
    const cliExport = JSON.parse(
      run(cliBin, ['export', heroDir, '--out', join(workDir, 'cli-export'), '--formats', 'png,manifest,zip'], consumerDir),
    ) as { schema?: string; files?: Array<{ path?: string; sha256?: string }> };
    if (cliExport.schema !== 'pxs-gen/export-manifest/1' || !Array.isArray(cliExport.files) || cliExport.files.length === 0) {
      fail(`installed CLI export manifest invalid: ${JSON.stringify(cliExport)}`);
    }
    const cliExportRepeat = JSON.parse(
      run(cliBin, ['export', heroDir, '--out', join(workDir, 'cli-export-repeat'), '--formats', 'png,manifest,zip'], consumerDir),
    ) as { files?: Array<{ path?: string; sha256?: string }> };
    if (JSON.stringify(cliExportRepeat.files) !== JSON.stringify(cliExport.files)) {
      fail('installed CLI export repeat run produced different files[].sha256');
    }
    const guidesDir = join(workDir, 'guides');
    const cliGuide = JSON.parse(
      run(cliBin, ['guide', '--out', guidesDir], consumerDir),
    ) as { schema?: string };
    if (cliGuide.schema !== 'pxs-gen/prompt-template/1' || !existsSync(join(guidesDir, 'prompt-template.json'))) {
      fail(`installed CLI guide failed: ${JSON.stringify(cliGuide)}`);
    }
    await verifyStaticViewer(cliBin, consumerDir, previewArgs);

    // 2. MCP binary stdio JSON-RPC smoke with exactly eight v2 tools.
    const mcpBin = join(consumerNodeModules, '.bin', 'pxs-gen-mcp');
    const mcpRequests = [
      { jsonrpc: '2.0', id: 1, method: 'initialize' },
      { jsonrpc: '2.0', id: 2, method: 'tools/list' },
      {
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'pxs_validate', arguments: { workspace: heroDir } },
      },
      {
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: {
          name: 'pxs_export',
          arguments: { workspace: heroDir, out: join(workDir, 'mcp-export'), formats: 'png,manifest' },
        },
      },
    ]
      .map((request) => JSON.stringify(request))
      .join('\n')
      .concat('\n');
    const mcpStdout = run(mcpBin, [], consumerDir, mcpRequests);
    const mcpResponses = mcpStdout
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as { id: number; result?: Record<string, unknown>; error?: unknown });
    const initResp = mcpResponses.find((response) => response.id === 1)?.result as
      | { serverInfo?: { name?: string; version?: string } }
      | undefined;
    if (initResp?.serverInfo?.version !== rootManifest.version) {
      fail(`installed MCP serverInfo.version=${String(initResp?.serverInfo?.version)}, expected ${rootManifest.version}`);
    }
    const toolsResp = mcpResponses.find((response) => response.id === 2)?.result as
      | { tools?: Array<{ name?: string }> }
      | undefined;
    const toolNames = Array.isArray(toolsResp?.tools)
      ? toolsResp.tools.map((tool) => tool.name)
      : [];
    if (JSON.stringify(toolNames) !== JSON.stringify(MCP_TOOLS)) {
      fail(`installed MCP tools/list expected eight v2 tools, got ${JSON.stringify(toolNames)}`);
    }
    const validateToolResp = mcpResponses.find((response) => response.id === 3)?.result as
      | { content?: Array<{ text?: string }> }
      | undefined;
    const validateToolPayload = JSON.parse(validateToolResp?.content?.[0]?.text ?? '{}') as { ok?: boolean };
    if (validateToolPayload.ok !== true) {
      fail(`installed MCP pxs_validate failed: ${JSON.stringify(validateToolPayload)}`);
    }
    const exportToolResp = mcpResponses.find((response) => response.id === 4)?.result as
      | { isError?: boolean; content?: Array<{ text?: string }> }
      | undefined;
    if (!exportToolResp || exportToolResp.isError === true) {
      fail(`installed MCP pxs_export failed: ${JSON.stringify(exportToolResp)}`);
    }
    const exportToolPayload = JSON.parse(exportToolResp.content?.[0]?.text ?? '{}') as { schema?: string };
    if (exportToolPayload.schema !== 'pxs-gen/export-manifest/1') {
      fail(`installed MCP pxs_export manifest invalid: ${JSON.stringify(exportToolPayload)}`);
    }

    // 3. SSR-safe Node import probe inside the consumer: four subpaths, zero DOM globals.
    const probe = `
import { registerHooks } from 'node:module';
const resolutions = [];
registerHooks({
  resolve(specifier, context, nextResolve) {
    const result = nextResolve(specifier, context);
    resolutions.push(result.url);
    return result;
  },
});
const DOM_GLOBALS = [
  'window', 'document', 'navigator', 'self', 'HTMLElement', 'HTMLCanvasElement',
  'HTMLImageElement', 'Image', 'ImageData', 'OffscreenCanvas', 'CanvasRenderingContext2D',
  'OffscreenCanvasRenderingContext2D', 'WebGLRenderingContext', 'requestAnimationFrame',
  'cancelAnimationFrame', 'DOMMatrix', 'DOMParser', 'XMLSerializer', 'Event', 'CustomEvent',
  'Node', 'Element', 'Document', 'localStorage', 'sessionStorage',
];
const before = new Set(Object.getOwnPropertyNames(globalThis));
const protocol = await import('pxs-gen/protocol');
const pixel = await import('pxs-gen/pixel');
const runtime = await import('pxs-gen/runtime');
const renderCanvas2d = await import('pxs-gen/render-canvas2d');
const newlyDefined = DOM_GLOBALS.filter(
  (name) => !before.has(name) && Object.prototype.hasOwnProperty.call(globalThis, name),
);
async function rejected(specifier) {
  try {
    await import(specifier);
    return false;
  } catch {
    return true;
  }
}
let rootRejected = false;
try {
  await import('pxs-gen');
} catch {
  rootRejected = true;
}
const disallowedRejected = {
  cli: await rejected('pxs-gen/cli'),
  mcp: await rejected('pxs-gen/mcp'),
  workspace: await rejected('pxs-gen/workspace'),
  viewer: await rejected('pxs-gen/viewer'),
};
console.log(JSON.stringify({
  newlyDefined,
  loaded: [
    typeof protocol.validateV2Bundle,
    typeof pixel.compileV2Character,
    typeof runtime.createV2Playback,
    typeof renderCanvas2d.drawFrame,
  ],
  resolutions,
  rootRejected,
  disallowedRejected,
}));
`;
    const probeResult = JSON.parse(
      run(process.execPath, ['--input-type=module', '-e', probe], consumerReal),
    ) as {
      newlyDefined: string[];
      loaded: string[];
      resolutions: string[];
      rootRejected: boolean;
      disallowedRejected: Record<string, boolean>;
    };
    if (JSON.stringify(probeResult.loaded) !== JSON.stringify(['function', 'function', 'function', 'function'])) {
      fail(`unexpected installed core exports: ${JSON.stringify(probeResult.loaded)}`);
    }
    if (probeResult.newlyDefined.length > 0) {
      fail(`installed core packages defined DOM globals: ${JSON.stringify(probeResult.newlyDefined)}`);
    }
    if (!probeResult.rootRejected) fail("import('pxs-gen') did not reject");
    for (const name of ['cli', 'mcp', 'workspace', 'viewer']) {
      if (!probeResult.disallowedRejected[name]) fail(`import('pxs-gen/${name}') did not reject`);
    }
    const installedDistUrl = pathToFileURL(join(consumerReal, 'node_modules', 'pxs-gen', 'dist')).href;
    if (!probeResult.resolutions.every((url) => url.startsWith(`${installedDistUrl}/`))) {
      fail(`installed core resolutions escaped pxs-gen dist: ${JSON.stringify(probeResult.resolutions)}`);
    }

    // 4. Strict TypeScript check importing four core subpaths and both companion packages.
    writeFileSync(
      join(consumerDir, 'index.ts'),
      `import type { V2Bundle, V2ValidationResult } from 'pxs-gen/protocol';
import { validateV2Bundle } from 'pxs-gen/protocol';
import type { V2Character, V2CompileOptions, V2Frame } from 'pxs-gen/pixel';
import { compileV2Character } from 'pxs-gen/pixel';
import type { V2PlaybackSample, V2Runtime } from 'pxs-gen/runtime';
import { createV2Playback } from 'pxs-gen/runtime';
import type { ControllerOptions, PixelDrawingContext } from 'pxs-gen/render-canvas2d';
import { CharacterController, drawFrame } from 'pxs-gen/render-canvas2d';
import { main as runCliMain } from '@pxs-gen/cli';
import { TOOLS, handleMessage } from '@pxs-gen/mcp';

export async function verifyTypes(
  bundle: V2Bundle,
  frame: V2Frame,
  ctx: PixelDrawingContext,
): Promise<void> {
  const validation: V2ValidationResult = validateV2Bundle(bundle);
  const options: V2CompileOptions = { facing: 'e' };
  const character: V2Character = compileV2Character(bundle, options);
  const runtime: V2Runtime = createV2Playback(character);
  runtime.play(runtime.actionIds[0]!);
  const sample: V2PlaybackSample = runtime.step(16);
  const controllerOptions: ControllerOptions = { character };
  const controller: CharacterController = new CharacterController(controllerOptions);
  const response = await handleMessage({ jsonrpc: '2.0', id: 1, method: 'ping' });
  void validation;
  void sample;
  void controller;
  void response;
  void TOOLS;
  void runCliMain;
  drawFrame(ctx, frame);
}
`,
    );
    writeFileSync(
      join(consumerDir, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          target: 'ES2023',
          lib: ['ES2023'],
          types: ['node'],
          module: 'NodeNext',
          moduleResolution: 'NodeNext',
          strict: true,
          noEmit: true,
          skipLibCheck: false,
          verbatimModuleSyntax: true,
        },
        include: ['index.ts'],
      }),
    );
    const tsc = resolve(REPO_ROOT, 'node_modules', '.bin', 'tsc');
    run(tsc, ['-p', join(consumerDir, 'tsconfig.json')], consumerDir);

    process.stdout.write(
      `${JSON.stringify({
        ok: true,
        version: rootManifest.version,
        stagingRoot: PACKAGES_OUT_ROOT,
        packages: tarballs.map(({ name, version, size }) => ({ name, version, size })),
        provenance,
        mcpTools: MCP_TOOLS,
        cliCommands: CLI_COMMANDS,
      })}\n`,
    );
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

await main();
