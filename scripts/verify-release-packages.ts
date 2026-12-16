/**
 * Packs and installs all six publishable packages (pxs-gen + @pxs-gen/{cli,mcp,voxel,render-pixi,matter})
 * into an isolated temporary consumer directory and verifies CLI execution, bundled templates,
 * viewer dist resolution, MCP JSON-RPC stdio server, SSR-safe optional imports, and strict NodeNext types.
 */

import { spawnSync } from 'node:child_process';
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
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

import { PUBLIC_PACKAGES } from './release-packages.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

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

function collectEmittedFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectEmittedFiles(full));
    else if (entry.name.endsWith('.js') || entry.name.endsWith('.d.ts')) out.push(full);
  }
  return out.sort();
}

function assertCleanSpecifiers(distDir: string): void {
  for (const file of collectEmittedFiles(distDir)) {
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
        if (specifier.startsWith('@pxs-gen/')) {
          fail(`${file} retains workspace specifier "${specifier}"`);
        }
        if (/^\.[^'"\n]*\.ts$/.test(specifier)) {
          fail(`${file} retains relative .ts specifier "${specifier}"`);
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
}

const rootManifest = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as {
  version: string;
};

assertCleanSpecifiers(join(REPO_ROOT, 'dist'));
for (const pkg of PUBLIC_PACKAGES) {
  if (pkg.isRoot) continue;
  const pkgDist = join(REPO_ROOT, pkg.dir, 'dist');
  if (!existsSync(pkgDist)) {
    fail(`missing staged build for ${pkg.name} at ${pkgDist}; run "npm run build:packages" first`);
  }
  assertCleanSpecifiers(pkgDist);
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
    const pkgDir = resolve(REPO_ROOT, pkg.dir);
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
      ...tarballs.map((t) => t.path),
    ],
    consumerDir,
  );

  // Link peer and Node type packages from repo node_modules for offline consumer verification.
  const consumerNodeModules = join(consumerDir, 'node_modules');
  for (const peer of ['three', '@types/three', '@types/node']) {
    const src = join(REPO_ROOT, 'node_modules', peer);
    const dst = join(consumerNodeModules, peer);
    mkdirSync(dirname(dst), { recursive: true });
    if (!existsSync(dst)) symlinkSync(src, dst, 'dir');
  }

  // 1. CLI binary smoke: init from bundled templates, validate, simulate, build.
  const cliBin = join(consumerNodeModules, '.bin', 'pxs-gen');
  run(cliBin, ['init', heroDir, '--template', 'pro-vanguard-48'], consumerDir);
  const validateResult = JSON.parse(
    run(cliBin, ['validate', '--workspace', heroDir, '--strict', '--craft'], consumerDir),
  ) as { ok: boolean; craft?: { passed: boolean } };
  if (!validateResult.ok || !validateResult.craft?.passed) {
    fail(`installed CLI validate failed: ${JSON.stringify(validateResult)}`);
  }
  const simResult = JSON.parse(
    run(cliBin, ['simulate', '--workspace', heroDir, '--ticks', '30', '--seed', '42', '--strict'], consumerDir),
  ) as { tickCount: number; stats: { rejectedIntents: number; duplicateTriggers: number } };
  if (simResult.tickCount !== 30 || simResult.stats.rejectedIntents !== 0 || simResult.stats.duplicateTriggers !== 0) {
    fail(`installed CLI simulate failed: ${JSON.stringify(simResult)}`);
  }
  run(cliBin, ['build', '--workspace', heroDir, '--out', heroDist], consumerDir);
  if (!existsSync(join(heroDist, 'character.source.json')) || !existsSync(join(heroDist, 'character.baked.json'))) {
    fail(`installed CLI build missed expected outputs in ${heroDist}`);
  }

  // 2. MCP binary stdio JSON-RPC smoke.
  const mcpBin = join(consumerNodeModules, '.bin', 'pxs-gen-mcp');
  const mcpRequests = [
    { jsonrpc: '2.0', id: 1, method: 'initialize' },
    { jsonrpc: '2.0', id: 2, method: 'tools/list' },
    {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'pxs_validate', arguments: { workspace: heroDir, strict: true, craft: true } },
    },
  ]
    .map((req) => JSON.stringify(req))
    .join('\n')
    .concat('\n');
  const mcpStdout = run(mcpBin, [], consumerDir, mcpRequests);
  const mcpResponses = mcpStdout
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line) as { id: number; result?: Record<string, unknown>; error?: unknown });
  const initResp = mcpResponses.find((r) => r.id === 1)?.result as
    | { serverInfo?: { name?: string; version?: string } }
    | undefined;
  if (initResp?.serverInfo?.version !== rootManifest.version) {
    fail(`installed MCP serverInfo.version=${String(initResp?.serverInfo?.version)}, expected ${rootManifest.version}`);
  }
  const toolsResp = mcpResponses.find((r) => r.id === 2)?.result as { tools?: unknown[] } | undefined;
  if (!Array.isArray(toolsResp?.tools) || toolsResp.tools.length !== 18) {
    fail(`installed MCP tools/list expected 18 tools, got ${String(toolsResp?.tools?.length)}`);
  }
  const validateToolResp = mcpResponses.find((r) => r.id === 3)?.result as
    | { content?: Array<{ text?: string }> }
    | undefined;
  const validateToolPayload = JSON.parse(validateToolResp?.content?.[0]?.text ?? '{}') as { ok?: boolean };
  if (!validateToolPayload.ok) {
    fail(`installed MCP pxs_validate failed: ${JSON.stringify(validateToolPayload)}`);
  }

  // 3. SSR-safe Node import & viewer dist resolution probe inside consumer.
  const consumerReal = realpathSync(consumerDir);
  const probe = `
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DOM_GLOBALS = [
  'window', 'document', 'navigator', 'self', 'HTMLElement', 'HTMLCanvasElement',
  'OffscreenCanvas', 'CanvasRenderingContext2D', 'WebGLRenderingContext',
];
const before = new Set(Object.getOwnPropertyNames(globalThis));
const matter = await import('@pxs-gen/matter');
const pixi = await import('@pxs-gen/render-pixi');
const voxel = await import('@pxs-gen/voxel');
const newlyDefined = DOM_GLOBALS.filter(
  (name) => !before.has(name) && Object.prototype.hasOwnProperty.call(globalThis, name),
);
const runtimeEntry = fileURLToPath(import.meta.resolve('pxs-gen/runtime'));
const viewerDistCandidate = resolve(dirname(runtimeEntry), '../..');
const viewerDistOk = existsSync(join(viewerDistCandidate, 'runtime/src/index.js'));
console.log(JSON.stringify({
  newlyDefined,
  exports: [
    typeof matter.registerMatterExtension,
    typeof pixi.mountPixiCharacter,
    typeof voxel.createVoxelScene,
  ],
  viewerDistOk,
  runtimeEntry,
}));
`;
  const probeResult = JSON.parse(
    run(process.execPath, ['--input-type=module', '-e', probe], consumerReal),
  ) as {
    newlyDefined: string[];
    exports: string[];
    viewerDistOk: boolean;
    runtimeEntry: string;
  };
  if (probeResult.newlyDefined.length > 0) {
    fail(`installed companion packages defined DOM globals: ${JSON.stringify(probeResult.newlyDefined)}`);
  }
  if (JSON.stringify(probeResult.exports) !== JSON.stringify(['function', 'function', 'function'])) {
    fail(`unexpected installed companion exports: ${JSON.stringify(probeResult.exports)}`);
  }
  if (!probeResult.viewerDistOk) {
    fail(`installed viewer dist resolution failed for ${probeResult.runtimeEntry}`);
  }

  // 4. Strict TypeScript check importing all 6 packages.
  writeFileSync(
    join(consumerDir, 'index.ts'),
    `import { validateBundle, type CharacterBundle } from 'pxs-gen/protocol';
import { LiveCharacterBank } from 'pxs-gen/pixel';
import { Runtime } from 'pxs-gen/runtime';
import { drawFrame, type PixelDrawingContext } from 'pxs-gen/render-canvas2d';
import { registerMatterExtension, createMatterPlugin } from '@pxs-gen/matter';
import { mountPixiCharacter, type PixiTextureSurface } from '@pxs-gen/render-pixi';
import { createVoxelScene } from '@pxs-gen/voxel';
import { main as runCliMain } from '@pxs-gen/cli';
import { handleMessage } from '@pxs-gen/mcp';

export function verifyTypes(bundle: CharacterBundle, ctx: PixelDrawingContext, surface: PixiTextureSurface): void {
  validateBundle(bundle);
  const bank = new LiveCharacterBank(bundle, { maxEntries: 16 });
  const runtime = new Runtime({ bundle, seed: 1, fixedDtMs: 16 });
  createMatterPlugin({ bundle });
  mountPixiCharacter({ runtime, bank, surface });
  void registerMatterExtension;
  void createVoxelScene;
  void drawFrame;
  void runCliMain;
  void handleMessage;
  void ctx;
}
`,
  );
  writeFileSync(
    join(consumerDir, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        target: 'ES2023',
        lib: ['ES2023', 'DOM'],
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
      packages: tarballs.map(({ name, version, size }) => ({ name, version, size })),
    })}\n`,
  );
} finally {
  rmSync(workDir, { recursive: true, force: true });
}
