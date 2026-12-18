import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import {
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import type { TestContext } from 'node:test';

import { canonicalStringify, type V2Bundle } from '@pxs-gen/protocol';
import {
  CharacterWorkspace,
  convertPngToParts,
  decodePng,
  encodePng,
} from '@pxs-gen/workspace';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const CLI_BIN = resolve(REPO_ROOT, 'packages/cli/src/bin.ts');
const STARTER_DIR = resolve(REPO_ROOT, 'fixtures/starter-humanoid');
const HAIR_PNG = resolve(REPO_ROOT, 'packages/workspace/test/fixtures/import/hair-64.png');
const PROTECTED_JOINTS = [[29, 32], [35, 32], [30, 42], [34, 42]] as const;
const ROUND_TRIP_SLOTS: Readonly<Record<string, readonly string[]>> = {
  knight: ['helmet', 'chest'],
  mage: ['hair', 'chest'],
  rogue: ['hair', 'chest'],
  engineer: ['helmet', 'chest'],
  archer: ['hair', 'chest'],
};

function runCli(args: string[]): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [CLI_BIN, ...args], { cwd: REPO_ROOT, encoding: 'utf8' });
}

function tempDir(t: TestContext, prefix = 'pxs-gen-cli-import-'): string {
  const root = mkdtempSync(join(tmpdir(), prefix));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function parseStdout(child: SpawnSyncReturns<string>): Record<string, unknown> {
  const payload = JSON.parse(child.stdout) as Record<string, unknown>;
  assert.equal(child.stdout, `${canonicalStringify(payload)}\n`);
  return payload;
}

function parseError(stderr: string): { code: string; message: string; details: unknown } {
  const error = JSON.parse(stderr) as { code: string; message: string; details: unknown };
  assert.equal(stderr, `${canonicalStringify(error)}\n`);
  return error;
}

function clearCanvasPixels(
  bytes: Uint8Array,
  pixels: readonly (readonly [number, number])[],
): Uint8Array {
  const decoded = decodePng(bytes);
  const rgba = new Uint8Array(decoded.rgba);
  const scale = decoded.width / 64;
  for (const [cx, cy] of pixels) {
    for (let oy = 0; oy < scale; oy += 1) {
      for (let ox = 0; ox < scale; ox += 1) {
        const at = ((cy * scale + oy) * decoded.width + cx * scale + ox) * 4;
        rgba[at + 3] = 0;
      }
    }
  }
  return encodePng(decoded.width, decoded.height, rgba);
}

// Full-character renders fill the chest region, so clearing protected-joint
// pixels changes the ±2 alignment. Iterate cleared source pixels against the
// reported chest shift until the set is stable for the final drift.
function touchUpChest(
  renderPng: Uint8Array,
  base: V2Bundle,
): { png: Uint8Array; cleared: readonly (readonly [number, number])[] } {
  const cleared = new Map<string, readonly [number, number]>();
  for (let iteration = 0; iteration < 25; iteration += 1) {
    const touched = clearCanvasPixels(renderPng, [...cleared.values()]);
    const probe = convertPngToParts(base, {
      background: 'transparent',
      ramp: 3,
      characterId: 'touch-up-probe',
      parts: { chest: touched },
      poses: {},
      rampNames: {},
    });
    const drift = probe.diagnostics.find((diagnostic) =>
      diagnostic.code === 'IMPORT_DRIFT' && diagnostic.slot === 'chest');
    const details = (drift?.details ?? { dx: 0, dy: 0 }) as { dx: number; dy: number };
    let added = false;
    for (const [jx, jy] of PROTECTED_JOINTS) {
      const x = jx - details.dx;
      const y = jy - details.dy;
      const key = `${String(x)},${String(y)}`;
      if (cleared.has(key)) continue;
      cleared.set(key, [x, y]);
      added = true;
    }
    if (!added) return { png: touched, cleared: [...cleared.values()] };
  }
  throw new Error('chest protected-joint touch-up did not stabilize');
}

for (const [name, slots] of Object.entries(ROUND_TRIP_SLOTS)) {
  test(`round trip ${name}: render idle frame 0 -> chest failure -> touch-up -> import -> validate --strict -> qa-fidelity --strict`, (t: TestContext) => {
    const root = tempDir(t);
    const sourceDir = join(root, 'source');
    mkdirSync(sourceDir, { recursive: true });
    writeFileSync(
      join(sourceDir, 'character.json'),
      readFileSync(resolve(REPO_ROOT, 'examples/characters', name, 'character.json')),
    );
    const renderPath = join(root, 'render.png');
    const render = runCli([
      'render', sourceDir,
      '--action', 'idle', '--frame', '0', '--out', renderPath,
    ]);
    assert.equal(render.status, 0, render.stderr);
    const renderBytes = readFileSync(renderPath);
    const decoded = decodePng(renderBytes);
    assert.equal(decoded.width, 256);
    assert.equal(decoded.height, 256);

    // Without protected-joint touch-up, the supplied chest slot fails strict compilation.
    const rawOutPath = join(root, `${name}-raw.json`);
    const rawParts = slots.map((slot) => `${slot}=${renderPath}`).join(',');
    const rawImported = runCli([
      'import', STARTER_DIR,
      '--parts', rawParts,
      '--id', `${name}-variant`,
      '--out', rawOutPath,
    ]);
    assert.equal(rawImported.status, 0, rawImported.stderr);
    const rawFresh = join(root, 'raw-workspace');
    mkdirSync(rawFresh, { recursive: true });
    writeFileSync(join(rawFresh, 'character.json'), readFileSync(rawOutPath));
    const rawValidated = runCli(['validate', rawFresh, '--strict']);
    assert.equal(rawValidated.status, 3, rawValidated.stderr || rawValidated.stdout);
    const rawIssues = JSON.parse(rawValidated.stdout) as {
      ok: boolean;
      issues: Array<{ code: string }>;
    };
    assert.equal(rawIssues.ok, false);
    assert.ok(rawIssues.issues.some((issue) => issue.code === 'LAYER_CLIPPING'));

    const base = JSON.parse(readFileSync(join(STARTER_DIR, 'character.json'), 'utf8')) as V2Bundle;
    const touchUp = touchUpChest(renderBytes, base);
    assert.ok(touchUp.cleared.length > 0);
    const chestPath = join(root, `${name}-chest.png`);
    writeFileSync(chestPath, touchUp.png);

    const outPath = join(root, `${name}-variant.json`);
    const parts = slots.map((slot) =>
      `${slot}=${slot === 'chest' ? chestPath : renderPath}`).join(',');
    const imported = runCli([
      'import', STARTER_DIR,
      '--parts', parts,
      '--id', `${name}-variant`,
      '--out', outPath,
    ]);
    assert.equal(imported.status, 0, imported.stderr);
    assert.equal(imported.stderr, '');
    const payload = parseStdout(imported);
    assert.equal(payload.ok, true);
    assert.ok(Array.isArray(payload.diagnostics));
    assert.ok(payload.diagnostics.every((diagnostic) =>
      typeof diagnostic === 'object' && diagnostic !== null
      && 'code' in diagnostic
      && (diagnostic.code === 'IMPORT_DRIFT' || diagnostic.code === 'IMPORT_OVERFLOW')));
    assert.equal(payload.written, outPath);
    assert.ok(Array.isArray(payload.parts) && payload.parts.length >= slots.length);

    const fresh = join(root, 'workspace');
    mkdirSync(fresh, { recursive: true });
    writeFileSync(join(fresh, 'character.json'), readFileSync(outPath));
    const validated = runCli(['validate', fresh, '--strict']);
    assert.equal(validated.status, 0, validated.stderr || validated.stdout);
    assert.deepEqual(JSON.parse(validated.stdout), { ok: true, issues: [] });

    const qa = spawnSync(
      process.execPath,
      [resolve(REPO_ROOT, 'scripts/qa-fidelity.ts'), '--bundle', outPath, '--strict'],
      { cwd: REPO_ROOT, encoding: 'utf8' },
    );
    assert.equal(qa.status, 0, qa.stderr || qa.stdout);
    const qaReport: unknown = JSON.parse(qa.stdout);
    assert.ok(typeof qaReport === 'object' && qaReport !== null && 'ok' in qaReport && qaReport.ok === true);
  });
}

test('--write creates a before-import checkpoint, bumps the revision and updates character.json', async (t: TestContext) => {
  const root = tempDir(t);
  const workspaceDir = join(root, 'workspace');
  const init = runCli(['init', workspaceDir]);
  assert.equal(init.status, 0, init.stderr);
  const workspace = await CharacterWorkspace.open(workspaceDir);
  const beforeRevision = workspace.revision;
  assert.equal(workspace.readBundle().id, 'starter-humanoid');

  const imported = runCli([
    'import', workspaceDir,
    '--parts', `hair=${HAIR_PNG}`,
    '--id', 'written-hero',
    '--write',
  ]);
  assert.equal(imported.status, 0, imported.stderr);
  assert.equal(imported.stderr, '');
  const payload = parseStdout(imported);
  assert.equal(payload.ok, true);
  assert.equal(payload.written, join(workspace.path, 'character.json'));

  const reopened = await CharacterWorkspace.open(workspaceDir);
  assert.ok(reopened.revision > beforeRevision);
  const checkpoints = reopened.listCheckpoints();
  const beforeImport = checkpoints.find((checkpoint) => checkpoint.name === 'before-import');
  assert.ok(beforeImport, 'expected a before-import checkpoint');
  assert.ok(beforeImport.revision <= reopened.revision);
  const bundle = reopened.readBundle();
  assert.equal(bundle.id, 'written-hero');
  assert.equal(bundle.parts.hair?.id, 'hair-written-hero');

  const validated = runCli(['validate', workspaceDir, '--strict']);
  assert.equal(validated.status, 0, validated.stderr || validated.stdout);
  assert.deepEqual(JSON.parse(validated.stdout), { ok: true, issues: [] });
});

test('dry run writes nothing', async (t: TestContext) => {
  const root = tempDir(t);
  const workspaceDir = join(root, 'workspace');
  assert.equal(runCli(['init', workspaceDir]).status, 0);
  const beforeRaw = readFileSync(join(workspaceDir, 'character.json'), 'utf8');
  const before = await CharacterWorkspace.open(workspaceDir);
  const beforeRevision = before.revision;
  const beforeCheckpoints = before.listCheckpoints();

  const dry = runCli(['import', workspaceDir, '--parts', `hair=${HAIR_PNG}`]);
  assert.equal(dry.status, 0, dry.stderr);
  assert.equal(dry.stderr, '');
  const payload = parseStdout(dry);
  assert.equal(payload.ok, true);
  assert.equal(Object.hasOwn(payload, 'written'), false);
  assert.equal(readFileSync(join(workspaceDir, 'character.json'), 'utf8'), beforeRaw);
  const after = await CharacterWorkspace.open(workspaceDir);
  assert.equal(after.revision, beforeRevision);
  assert.deepEqual(after.listCheckpoints(), beforeCheckpoints);

  const fixtureDry = runCli(['import', STARTER_DIR, '--parts', `hair=${HAIR_PNG}`]);
  assert.equal(fixtureDry.status, 0, fixtureDry.stderr);
  assert.equal(existsSync(join(STARTER_DIR, '.pxs-gen')), false);
});

test('positional .json base creates no .pxs-gen directory', (t: TestContext) => {
  const root = tempDir(t);
  const basePath = join(root, 'base.json');
  writeFileSync(basePath, readFileSync(join(STARTER_DIR, 'character.json')));
  const outPath = join(root, 'out.json');
  const imported = runCli([
    'import', basePath,
    '--parts', `hair=${HAIR_PNG}`,
    '--id', 'json-hero',
    '--out', outPath,
  ]);
  assert.equal(imported.status, 0, imported.stderr);
  assert.equal(imported.stderr, '');
  const payload = parseStdout(imported);
  assert.equal(payload.ok, true);
  assert.equal(payload.written, outPath);
  assert.equal(existsSync(outPath), true);
  const bundle = JSON.parse(readFileSync(outPath, 'utf8')) as V2Bundle;
  assert.equal(bundle.id, 'json-hero');
  assert.equal(bundle.parts.hair?.id, 'hair-json-hero');
  assert.equal(existsSync(join(root, '.pxs-gen')), false);

  const dry = runCli(['import', basePath, '--parts', `hair=${HAIR_PNG}`]);
  assert.equal(dry.status, 0, dry.stderr);
  assert.equal(existsSync(join(root, '.pxs-gen')), false);
});

test('--fit fits a 24 px silhouette on the ground line without IMPORT_DRIFT', (t: TestContext) => {
  const root = tempDir(t);
  const rgba = new Uint8Array(64 * 64 * 4);
  const colors = ['#802020', '#c04040', '#f08080'];
  const set = (x: number, y: number, hex: string): void => {
    const at = (y * 64 + x) * 4;
    rgba[at] = Number.parseInt(hex.slice(1, 3), 16);
    rgba[at + 1] = Number.parseInt(hex.slice(3, 5), 16);
    rgba[at + 2] = Number.parseInt(hex.slice(5, 7), 16);
    rgba[at + 3] = 255;
  };
  for (let y = 20; y <= 27; y += 1) {
    for (let x = 30; x <= 34; x += 1) set(x, y, colors[(x - 30) % 3]!);
  }
  for (let y = 58; y <= 59; y += 1) {
    for (let x = 10; x <= 50; x += 1) set(x, y, '#505050');
  }
  const pngPath = join(root, 'full.png');
  writeFileSync(pngPath, encodePng(64, 64, rgba));
  const outPath = join(root, 'fitted.json');
  const child = runCli([
    'import', STARTER_DIR,
    '--parts', `helmet=${pngPath}`,
    '--fit',
    '--out', outPath,
  ]);
  assert.equal(child.status, 0, child.stderr);
  const payload = parseStdout(child);
  assert.equal(payload.ok, true);
  assert.ok(Array.isArray(payload.parts));
  assert.equal(payload.written, outPath);
  const bundle = JSON.parse(readFileSync(outPath, 'utf8')) as V2Bundle;
  const raster = bundle.parts.helmet!.raster.default;
  assert.equal(raster.grid.length, 14);
  assert.ok(raster.grid.every((row) => row.length === 15));
  assert.deepEqual(raster.anchor, [7, 9]);
  assert.equal(bundle.parts.helmet!.hidesHair, true);
  const diagnostics = payload.diagnostics as Array<{ code: string }>;
  assert.equal(diagnostics.some((diagnostic) => diagnostic.code === 'IMPORT_DRIFT'), false);
});

test('usage, input and not-ok exit codes follow the CLI contract', (t: TestContext) => {
  const root = tempDir(t);
  const missingParts = runCli(['import', STARTER_DIR]);
  assert.equal(missingParts.status, 1);
  assert.equal(parseError(missingParts.stderr).code, 'USAGE');

  const badRamp = runCli(['import', STARTER_DIR, '--parts', `hair=${HAIR_PNG}`, '--ramp', '4']);
  assert.equal(badRamp.status, 1);
  assert.equal(parseError(badRamp.stderr).code, 'USAGE');

  const unknownFlag = runCli(['import', STARTER_DIR, '--parts', `hair=${HAIR_PNG}`, '--bogus']);
  assert.equal(unknownFlag.status, 1);
  assert.equal(parseError(unknownFlag.stderr).code, 'USAGE');

  const missingPng = runCli(['import', STARTER_DIR, '--parts', `hair=${join(root, 'missing.png')}`]);
  assert.equal(missingPng.status, 2);
  assert.equal(parseError(missingPng.stderr).code, 'IMPORT_INPUT_INVALID');

  const outPath = join(root, 'blocked.json');
  const bodySlot = runCli([
    'import', STARTER_DIR,
    '--parts', `head=${join(REPO_ROOT, 'packages/workspace/test/fixtures/import/head.png')}`,
    '--out', outPath,
  ]);
  assert.equal(bodySlot.status, 3);
  assert.equal(bodySlot.stderr, '');
  const payload = parseStdout(bodySlot);
  assert.equal(payload.ok, false);
  assert.ok(Array.isArray(payload.diagnostics));
  assert.ok(payload.diagnostics.some((diagnostic) =>
    typeof diagnostic === 'object' && diagnostic !== null
    && 'code' in diagnostic && diagnostic.code === 'SLOT_NOT_ALLOWED'
    && 'slot' in diagnostic && diagnostic.slot === 'head'));
  assert.equal(existsSync(outPath), false);

  const basePath = join(root, 'base.json');
  writeFileSync(basePath, readFileSync(join(STARTER_DIR, 'character.json')));
  const writeJsonBase = runCli(['import', basePath, '--parts', `hair=${HAIR_PNG}`, '--write']);
  assert.equal(writeJsonBase.status, 2);
  assert.equal(parseError(writeJsonBase.stderr).code, 'IMPORT_INPUT_INVALID');
});

test('ramp name collisions are rejected and a slot own exclusive ramp can be replaced', (t: TestContext) => {
  const root = tempDir(t);
  const outPath = join(root, 'named.json');
  const collision = runCli([
    'import', STARTER_DIR,
    '--parts', `hair=${HAIR_PNG}`,
    '--name-ramp', 'hair=skin',
    '--out', outPath,
  ]);
  assert.equal(collision.status, 2);
  assert.equal(parseError(collision.stderr).code, 'IMPORT_INPUT_INVALID');
  assert.equal(existsSync(outPath), false);

  const safe = runCli([
    'import', STARTER_DIR,
    '--parts', `hair=${HAIR_PNG}`,
    '--name-ramp', 'hair=hair',
    '--out', outPath,
  ]);
  assert.equal(safe.status, 0, safe.stderr);
  const payload = parseStdout(safe);
  assert.equal(payload.ok, true);
  const bundle = JSON.parse(readFileSync(outPath, 'utf8')) as V2Bundle;
  assert.equal(bundle.palette.slotRamps.hair, 'hair');
  assert.equal(bundle.palette.ramps.hair?.length, 3);
});

test('malformed base fails WORKSPACE_INVALID exit 2 without writing anything', (t: TestContext) => {
  const root = tempDir(t);
  const malformed = canonicalStringify({
    id: 'demo',
    palette: { ramps: {}, slotRamps: {} },
    parts: {},
    equipment: {},
  });
  const baseDir = join(root, 'malformed');
  mkdirSync(baseDir, { recursive: true });
  const basePath = join(baseDir, 'character.json');
  writeFileSync(basePath, malformed);
  const outPath = join(root, 'malformed-out.json');

  const dry = runCli(['import', baseDir, '--parts', `hair=${HAIR_PNG}`]);
  assert.equal(dry.status, 2);
  assert.equal(parseError(dry.stderr).code, 'WORKSPACE_INVALID');

  const out = runCli(['import', baseDir, '--parts', `hair=${HAIR_PNG}`, '--out', outPath]);
  assert.equal(out.status, 2);
  assert.equal(parseError(out.stderr).code, 'WORKSPACE_INVALID');
  assert.equal(existsSync(outPath), false);

  const jsonPath = join(root, 'malformed.json');
  writeFileSync(jsonPath, malformed);
  const jsonDry = runCli(['import', jsonPath, '--parts', `hair=${HAIR_PNG}`]);
  assert.equal(jsonDry.status, 2);
  assert.equal(parseError(jsonDry.stderr).code, 'WORKSPACE_INVALID');

  const write = runCli(['import', baseDir, '--parts', `hair=${HAIR_PNG}`, '--write']);
  assert.equal(write.status, 2);
  assert.equal(parseError(write.stderr).code, 'WORKSPACE_INVALID');
  assert.equal(readFileSync(basePath, 'utf8'), malformed);
  assert.equal(existsSync(join(baseDir, '.pxs-gen')), false);
});

test('--out aliasing the input character.json is refused with INPUT_INVALID', async (t: TestContext) => {
  const root = tempDir(t);
  const workspaceDir = join(root, 'workspace');
  assert.equal(runCli(['init', workspaceDir]).status, 0);
  const characterPath = join(workspaceDir, 'character.json');
  const beforeRaw = readFileSync(characterPath, 'utf8');
  const workspace = await CharacterWorkspace.open(workspaceDir);
  const beforeRevision = workspace.revision;
  const beforeCheckpoints = workspace.listCheckpoints();

  const direct = runCli([
    'import', workspaceDir,
    '--parts', `hair=${HAIR_PNG}`,
    '--out', characterPath,
  ]);
  assert.equal(direct.status, 2);
  assert.equal(parseError(direct.stderr).code, 'INPUT_INVALID');

  const normalized = runCli([
    'import', workspaceDir,
    '--parts', `hair=${HAIR_PNG}`,
    '--out', join(workspaceDir, 'nested', '..', 'character.json'),
  ]);
  assert.equal(normalized.status, 2);
  assert.equal(parseError(normalized.stderr).code, 'INPUT_INVALID');

  const linkPath = join(root, 'character-link.json');
  symlinkSync(characterPath, linkPath);
  const linked = runCli([
    'import', workspaceDir,
    '--parts', `hair=${HAIR_PNG}`,
    '--out', linkPath,
  ]);
  assert.equal(linked.status, 2);
  assert.equal(parseError(linked.stderr).code, 'INPUT_INVALID');

  const hardLinkPath = join(root, 'character-hardlink.json');
  linkSync(characterPath, hardLinkPath);
  const hardLinked = runCli([
    'import', workspaceDir,
    '--parts', `hair=${HAIR_PNG}`,
    '--out', hardLinkPath,
  ]);
  assert.equal(hardLinked.status, 2);
  assert.equal(parseError(hardLinked.stderr).code, 'INPUT_INVALID');

  const jsonBase = join(root, 'base.json');
  writeFileSync(jsonBase, beforeRaw);
  const jsonAlias = runCli([
    'import', jsonBase,
    '--parts', `hair=${HAIR_PNG}`,
    '--out', join(root, '.', 'base.json'),
  ]);
  assert.equal(jsonAlias.status, 2);
  assert.equal(parseError(jsonAlias.stderr).code, 'INPUT_INVALID');

  assert.equal(readFileSync(characterPath, 'utf8'), beforeRaw);
  const after = await CharacterWorkspace.open(workspaceDir);
  assert.equal(after.revision, beforeRevision);
  assert.deepEqual(after.listCheckpoints(), beforeCheckpoints);
});
