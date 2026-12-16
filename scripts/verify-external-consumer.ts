/**
 * External consumer proof for the packed pxs-gen tarball: manifest/tarball
 * shape, strict typecheck, DOM-free Node imports, and graph boundaries.
 */

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST_DIR = join(REPO_ROOT, 'dist');
const SUBPATHS = ['protocol', 'pixel', 'runtime', 'render-canvas2d'] as const;

function fail(message: string): never {
  throw new Error(message);
}

function run(command: string, args: string[], cwd: string): string {
  const child = spawnSync(command, args, { cwd, encoding: 'utf8' });
  if (child.status !== 0) {
    fail(`${command} ${args.join(' ')} failed (${child.status}):\n${child.stderr}${child.stdout}`);
  }
  return child.stdout;
}

function emittedFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...emittedFiles(full));
    else if (entry.name.endsWith('.js') || entry.name.endsWith('.d.ts')) out.push(full);
  }
  return out.sort();
}

const manifest = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as {
  name?: string;
  exports?: Record<string, unknown>;
  dependencies?: Record<string, string>;
  files?: string[];
};
if (manifest.name !== 'pxs-gen') fail(`root package name is ${String(manifest.name)}`);
if (manifest.dependencies && Object.keys(manifest.dependencies).length > 0) fail('root manifest has dependencies');
const expectedExportKeys = SUBPATHS.map((name) => `./${name}`).sort();
if (JSON.stringify(Object.keys(manifest.exports ?? {}).sort()) !== JSON.stringify(expectedExportKeys)) {
  fail(`root manifest exports must be exactly four subpaths: ${JSON.stringify(manifest.exports)}`);
}
for (const name of SUBPATHS) {
  const entry = manifest.exports?.[`./${name}`] as { types?: string; import?: string } | undefined;
  if (!entry) fail(`root manifest missing ./${name} export`);
  if (entry.types !== `./dist/${name}/src/index.d.ts` || entry.import !== `./dist/${name}/src/index.js`) {
    fail(`unexpected ./${name} export: ${JSON.stringify(entry)}`);
  }
}
if (JSON.stringify(manifest.files) !== JSON.stringify(['dist'])) fail(`unexpected files: ${JSON.stringify(manifest.files)}`);

for (const file of emittedFiles(DIST_DIR)) {
  const source = readFileSync(file, 'utf8');
  if (source.includes('@pxs-gen/')) fail(`${file} retains an @pxs-gen/ specifier`);
  if (/['"]\.[^'"\n]*\.ts['"]/.test(source)) fail(`${file} retains a relative .ts import`);
}

const workDir = mkdtempSync(join(tmpdir(), 'pxs-gen-consumer-'));
try {
  const packDir = join(workDir, 'pack');
  const consumerDir = join(workDir, 'consumer');
  run('mkdir', ['-p', packDir, consumerDir], workDir);
  const consumerRealDir = realpathSync(consumerDir);

  const pack = JSON.parse(run('npm', ['pack', '--json', '--pack-destination', packDir], REPO_ROOT)) as Array<{
    filename: string;
    files: Array<{ path: string }>;
  }>;
  if (pack.length !== 1) fail(`expected one packed tarball, got ${pack.length}`);
  const tarball = join(packDir, pack[0].filename);

  // npm pack --json reports paths without the leading package/ directory.
  const filePaths = pack[0].files.map((file) => file.path).sort();
  const distEntries = filePaths.filter((path) => /^dist\/[^/]+\/src\/index\.js$/.test(path)).sort();
  const expectedEntries = SUBPATHS.map((name) => `dist/${name}/src/index.js`).sort();
  if (JSON.stringify(distEntries) !== JSON.stringify(expectedEntries)) {
    fail(`unexpected dist subpath entries: ${JSON.stringify(distEntries)}`);
  }
  const requiredFiles = ['LICENSE', 'README.md', 'README.zh-CN.md', 'package.json'];
  const missing = requiredFiles.filter((path) => !filePaths.includes(path));
  if (missing.length > 0 || !filePaths.some((path) => path.startsWith('dist/'))) {
    fail(`tarball missing required files: ${JSON.stringify(missing)}; got ${JSON.stringify(filePaths)}`);
  }
  const unexpected = filePaths.filter(
    (path) =>
      path !== 'package.json' &&
      path !== 'LICENSE' &&
      path !== 'README.md' &&
      path !== 'README.zh-CN.md' &&
      !path.startsWith('dist/'),
  );
  if (unexpected.length > 0) {
    fail(`unexpected tarball files: ${JSON.stringify(unexpected)}; got ${JSON.stringify(filePaths)}`);
  }
  const tarList = run('tar', ['-tzf', tarball], workDir).trim().split('\n').sort();
  const requiredTar = ['package/LICENSE', 'package/README.md', 'package/README.zh-CN.md', 'package/package.json'];
  const missingTar = requiredTar.filter((path) => !tarList.includes(path));
  if (missingTar.length > 0 || !tarList.some((path) => path.startsWith('package/dist/'))) {
    fail(`tar missing required entries: ${JSON.stringify(missingTar)}; got ${JSON.stringify(tarList)}`);
  }
  const unexpectedTar = tarList.filter(
    (path) =>
      path !== 'package/package.json' &&
      path !== 'package/LICENSE' &&
      path !== 'package/README.md' &&
      path !== 'package/README.zh-CN.md' &&
      !path.startsWith('package/dist/'),
  );
  if (unexpectedTar.length > 0) fail(`unexpected tar entries: ${JSON.stringify(unexpectedTar)}`);

  const provenanceDir = 'dist/protocol/src/v2-assets';
  const provenanceManifestPath = `${provenanceDir}/LICENSE-MANIFEST.json`;
  if (!filePaths.includes(provenanceManifestPath)) {
    fail(`tarball missing protocol provenance manifest ${provenanceManifestPath}`);
  }
  const provenanceManifest = JSON.parse(
    run('tar', ['-xOf', tarball, `package/${provenanceManifestPath}`], workDir),
  ) as {
    schema?: string;
    files?: Record<string, { sourceKind?: string; author?: string; license?: string; sha256?: string }>;
  };
  if (provenanceManifest.schema !== 'pxs-gen/license-manifest/1') {
    fail(`unexpected provenance schema: ${String(provenanceManifest.schema)}`);
  }
  const provenanceEntries = Object.entries(provenanceManifest.files ?? {});
  if (provenanceEntries.length === 0) fail('provenance manifest lists no files');
  const expectedProvenanceFiles = [
    provenanceManifestPath,
    ...provenanceEntries.map(([name]) => `${provenanceDir}/${name}`),
  ].sort();
  const actualProvenanceFiles = filePaths.filter((path) => path.startsWith(`${provenanceDir}/`)).sort();
  if (JSON.stringify(actualProvenanceFiles) !== JSON.stringify(expectedProvenanceFiles)) {
    fail(`protocol provenance files mismatch: ${JSON.stringify(actualProvenanceFiles)}`);
  }
  for (const [name, meta] of provenanceEntries) {
    if (!/^[a-z0-9][a-z0-9.-]*\.json$/.test(name)) fail(`invalid provenance asset name "${name}"`);
    if (meta.sourceKind !== 'original' || meta.license !== 'MIT' || !meta.author) {
      fail(`provenance metadata incomplete for ${name}: ${JSON.stringify(meta)}`);
    }
    const content = run('tar', ['-xOf', tarball, `package/${provenanceDir}/${name}`], workDir);
    const digest = createHash('sha256').update(content, 'utf8').digest('hex');
    if (digest !== meta.sha256) {
      fail(`provenance hash mismatch for ${name}: ${digest} !== ${String(meta.sha256)}`);
    }
  }

  writeFileSync(join(consumerDir, 'package.json'), JSON.stringify({ name: 'external-consumer', private: true, type: 'module' }));
  run('npm', ['install', '--no-audit', '--no-fund', '--ignore-scripts', tarball], consumerDir);

  const consumerSource = `import type { V2Bundle, V2ValidationResult } from 'pxs-gen/protocol';
import { validateV2Bundle } from 'pxs-gen/protocol';
import type { V2Character, V2CompileOptions, V2Frame } from 'pxs-gen/pixel';
import { compileV2Character } from 'pxs-gen/pixel';
import type { V2PlaybackSample, V2Runtime } from 'pxs-gen/runtime';
import { createV2Playback } from 'pxs-gen/runtime';
import type { ControllerOptions, PixelDrawingContext } from 'pxs-gen/render-canvas2d';
import { CharacterController, drawFrame } from 'pxs-gen/render-canvas2d';

export function check(
  bundle: V2Bundle,
  frame: V2Frame,
  ctx: PixelDrawingContext,
): void {
  const validation: V2ValidationResult = validateV2Bundle(bundle);
  const options: V2CompileOptions = { facing: 'e' };
  const character: V2Character = compileV2Character(bundle, options);
  const runtime: V2Runtime = createV2Playback(character);
  runtime.play(runtime.actionIds[0]!);
  const sample: V2PlaybackSample = runtime.step(16);
  const controllerOptions: ControllerOptions = { character };
  const controller: CharacterController = new CharacterController(controllerOptions);
  void validation;
  void sample;
  void controller;
  drawFrame(ctx, frame);
}
`;
  writeFileSync(join(consumerDir, 'index.ts'), consumerSource);
  writeFileSync(
    join(consumerDir, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        target: 'ES2023',
        lib: ['ES2023'],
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
// Module loading boundary probe: only the four root subpaths are exported.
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
  const probeResult = JSON.parse(run(process.execPath, ['--input-type=module', '-e', probe], consumerDir)) as {
    newlyDefined: string[];
    loaded: string[];
    resolutions: string[];
    rootRejected: boolean;
    disallowedRejected: Record<string, boolean>;
  };
  if (JSON.stringify(probeResult.loaded) !== JSON.stringify(['function', 'function', 'function', 'function'])) {
    fail(`unexpected loaded exports: ${JSON.stringify(probeResult.loaded)}`);
  }
  if (probeResult.newlyDefined.length > 0) fail(`DOM globals defined: ${JSON.stringify(probeResult.newlyDefined)}`);
  if (!probeResult.rootRejected) fail("import('pxs-gen') did not reject");
  for (const name of ['cli', 'mcp', 'workspace', 'viewer']) {
    if (!probeResult.disallowedRejected[name]) fail(`import('pxs-gen/${name}') did not reject`);
  }
  if (!probeResult.resolutions.every((url) => url.startsWith('file:'))) {
    fail(`non-file resolution recorded: ${JSON.stringify(probeResult.resolutions)}`);
  }
  const forbidden = probeResult.resolutions.filter((url) =>
    ['cli/', 'mcp/', 'workspace/', 'viewer/', '@pxs-gen', 'packages/'].some((token) =>
      url.includes(token),
    ),
  );
  if (forbidden.length > 0) fail(`forbidden resolutions: ${JSON.stringify(forbidden)}`);
  const installedDistUrl = pathToFileURL(join(consumerRealDir, 'node_modules', 'pxs-gen', 'dist')).href;
  if (!probeResult.resolutions.every((url) => url.startsWith(`${installedDistUrl}/`))) {
    fail(`resolutions escaped installed package: ${JSON.stringify(probeResult.resolutions)}`);
  }
} finally {
  rmSync(workDir, { recursive: true, force: true });
}
