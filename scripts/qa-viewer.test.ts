import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { validateActionExtension, validateV2Bundle } from '../packages/protocol/src/index.ts';
import {
  ACTION_FRAME_IDS,
  SHOWCASE_ONLY_IDS,
  UsageError,
  buildScenarioCharacter,
  buildScenarioPlan,
  evaluateGates,
  expectedScreenshots,
  parseQaViewerArgs,
  qaViewerExitCode,
  scenarioStageFailures,
  type GateInput,
} from './qa-viewer.ts';
import { SHOWCASE_SOURCES } from './generate-viewer-showcase.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = join(REPO_ROOT, 'scripts', 'qa-viewer.ts');
const FIXTURES = join(REPO_ROOT, 'packages', 'viewer', 'test', 'fixtures');

interface GateFixture extends GateInput {
  captured: string[];
  scenarioFailures: string[];
}

function passingGateInput(): GateFixture {
  const showcaseIds = SHOWCASE_SOURCES.map((entry) => entry.id);
  return {
    consoleNetwork: { consoleErrors: [], pageErrors: [], httpErrors: [] },
    diagnostics: { window: { schema: 'pxs-gen/viewer-diagnostics/1' }, script: '{}', equal: true },
    scrollHeight: 1200,
    captured: expectedScreenshots(showcaseIds),
    expected: expectedScreenshots(showcaseIds),
    scenarioFailures: [],
  };
}

test('qa-viewer args parse defaults and reject usage errors', () => {
  const options = parseQaViewerArgs(['--dist', 'packages/viewer/dist', '--out', 'proof']);
  assert.equal(options.dist, resolve(process.cwd(), 'packages/viewer/dist'));
  assert.equal(options.out, resolve(process.cwd(), 'proof'));
  assert.equal(options.chrome, null);
  assert.equal(options.port, 0);
  assert.equal(options.showcaseOnly, false);
  assert.equal(options.character, null);
  assert.equal(options.extension, null);

  const custom = parseQaViewerArgs([
    '--dist', 'dist',
    '--out', 'out',
    '--chrome', '/bin/chrome',
    '--port', '4321',
    '--character', 'fixtures/starter-humanoid/character.json',
    '--extension', 'packages/viewer/test/fixtures/wave.json',
  ]);
  assert.equal(custom.chrome, resolve(process.cwd(), '/bin/chrome'));
  assert.equal(custom.port, 4321);
  assert.equal(custom.showcaseOnly, false);
  assert.equal(custom.character, resolve(process.cwd(), 'fixtures/starter-humanoid/character.json'));
  assert.equal(custom.extension, resolve(process.cwd(), 'packages/viewer/test/fixtures/wave.json'));

  const showcaseOnly = parseQaViewerArgs(['--dist', 'dist', '--out', 'out', '--showcase-only']);
  assert.equal(showcaseOnly.showcaseOnly, true);

  for (const args of [
    [],
    ['--dist', 'dist'],
    ['--out', 'out'],
    ['--dist', 'dist', '--out'],
    ['--dist', 'dist', '--out', 'out', '--unknown'],
    ['--dist', 'dist', '--out', 'out', '--dist', 'other'],
    ['--dist', 'dist', '--out', 'out', '--character'],
    ['--dist', 'dist', '--out', 'out', '--extension'],
    ['--dist', 'dist', '--out', 'out', '--character', 'a.json', '--character', 'b.json'],
    ['--dist', 'dist', '--out', 'out', '--extension', 'a.json', '--extension', 'b.json'],
    ['--dist', 'dist', '--out', 'out', '--showcase-only', '--showcase-only'],
    ['--dist', 'dist', '--out', 'out', '--port', '-1'],
    ['--dist', 'dist', '--out', 'out', '--port', '70000'],
    ['--dist', 'dist', '--out', 'out', '--port', '1.5'],
    ['--dist', 'dist', '--out', 'out', 'positional'],
  ]) {
    assert.throws(() => parseQaViewerArgs(args), UsageError, args.join(' '));
  }
});

test('qa-viewer scenario plan and screenshots follow the §7.7 order', () => {
  const showcaseIds = SHOWCASE_SOURCES.map((entry) => entry.id);
  assert.deepEqual(showcaseIds, [
    'humanoid-64', 'starter-humanoid', 'knight', 'mage', 'rogue', 'engineer', 'archer',
  ]);
  const plan = buildScenarioPlan(showcaseIds);
  assert.deepEqual(plan.map((step) => step.id), [
    'initial',
    ...showcaseIds.map((id) => `showcase-${id}`),
    'zoom-6',
    'zoom-8',
    'facing-left',
    'compare-onion',
    'compare-side',
    'guides',
    'slots',
    'toast-invalid',
    'extensions',
    'toast-bad-extension',
  ]);
  for (const step of plan) assert.ok(step.description.length > 0);

  assert.deepEqual(ACTION_FRAME_IDS, ['idle', 'walk', 'attack_sword_1']);
  assert.deepEqual(expectedScreenshots(showcaseIds), [
    'ui-initial.png',
    ...showcaseIds.map((id) => `ui-showcase-${id}.png`),
    'ui-controls.png',
    'ui-compare-onion.png',
    'ui-compare-side.png',
    'ui-guides.png',
    'ui-slots.png',
    'ui-toast-invalid.png',
    'action-frames-idle.png',
    'action-frames-walk.png',
    'action-frames-attack_sword_1.png',
  ]);

  assert.deepEqual(SHOWCASE_ONLY_IDS, [
    'starter-humanoid', 'knight', 'mage', 'rogue', 'engineer', 'archer',
  ]);
  assert.deepEqual(buildScenarioPlan(SHOWCASE_ONLY_IDS, true), [
    { id: 'initial', description: 'initial showcase load (humanoid-64 idle playing)' },
    ...SHOWCASE_ONLY_IDS.map((id) => ({ id: `showcase-${id}`, description: `switch showcase to ${id}` })),
  ]);
  assert.deepEqual(expectedScreenshots(SHOWCASE_ONLY_IDS, true), [
    'ui-starter-humanoid.png',
    'ui-knight.png',
    'ui-mage.png',
    'ui-rogue.png',
    'ui-engineer.png',
    'ui-archer.png',
  ]);
});

test('tracked viewer fixtures: wave.json is a valid per-layer extension, bad-ext.json is rejected', () => {
  const wave = JSON.parse(readFileSync(join(FIXTURES, 'wave.json'), 'utf8')) as {
    schemaVersion: string;
    id: string;
    layers: string[];
    frames: Array<{ durationMs: number; layers: Record<string, Record<string, unknown>> }>;
  };
  assert.equal(wave.schemaVersion, 'pxs-action-ext/2.0');
  assert.equal(wave.id, 'wave');
  assert.ok(Array.isArray(wave.layers) && wave.layers.length > 0);
  assert.ok(wave.frames.length >= 2);
  for (const frame of wave.frames) {
    assert.equal(typeof frame.durationMs, 'number');
    assert.ok(Object.keys(frame.layers).length > 0);
  }
  assert.equal(validateActionExtension(wave).ok, true);

  const starter = JSON.parse(
    readFileSync(join(REPO_ROOT, 'fixtures', 'starter-humanoid', 'character.json'), 'utf8'),
  ) as Record<string, unknown>;
  assert.equal(validateV2Bundle({ ...starter, actionExtensions: [wave] }).ok, true);

  const bad = JSON.parse(readFileSync(join(FIXTURES, 'bad-ext.json'), 'utf8')) as {
    schemaVersion: string;
  };
  assert.equal(bad.schemaVersion, 'pxs-action-ext/2.0');
  const result = validateActionExtension(bad);
  assert.equal(result.ok, false);
  assert.ok(result.issues.some((issue) => issue.severity === 'error'));
});

test('qa-viewer gates pass only with clean console/network, matching diagnostics, layout and screenshots', () => {
  const passing = evaluateGates(passingGateInput());
  assert.deepEqual(passing, { ok: true, failures: [] });

  const showcaseOnlyExpected = expectedScreenshots(SHOWCASE_ONLY_IDS, true);
  assert.equal(showcaseOnlyExpected.length, 6);
  assert.equal(evaluateGates({ ...passingGateInput(), captured: showcaseOnlyExpected, expected: showcaseOnlyExpected }).ok, true);

  const cases: Array<{ name: string; patch: (input: ReturnType<typeof passingGateInput>) => void; pattern: RegExp }> = [
    {
      name: 'console error',
      patch: (input) => { input.consoleNetwork.consoleErrors.push('boom'); },
      pattern: /consoleErrors/,
    },
    {
      name: 'page error',
      patch: (input) => { input.consoleNetwork.pageErrors.push('thrown'); },
      pattern: /pageErrors/,
    },
    {
      name: 'http error',
      patch: (input) => { input.consoleNetwork.httpErrors.push('404 /favicon.ico'); },
      pattern: /httpErrors/,
    },
    {
      name: 'diagnostics mismatch',
      patch: (input) => {
        if (input.diagnostics) input.diagnostics = { ...input.diagnostics, equal: false };
      },
      pattern: /diagnostics/,
    },
    {
      name: 'missing diagnostics',
      patch: (input) => { input.diagnostics = null; },
      pattern: /diagnostics/,
    },
    {
      name: 'scroll height',
      patch: (input) => { input.scrollHeight = 2001; },
      pattern: /scrollHeight/,
    },
    {
      name: 'missing screenshot',
      patch: (input) => {
        input.captured = input.captured.filter((name) => name !== 'ui-toast-invalid.png');
      },
      pattern: /ui-toast-invalid\.png/,
    },
    {
      name: 'scenario failure',
      patch: (input) => { input.scenarioFailures.push('toast did not appear'); },
      pattern: /toast did not appear/,
    },
  ];
  for (const entry of cases) {
    const input = passingGateInput();
    entry.patch(input);
    const result = evaluateGates(input);
    assert.equal(result.ok, false, entry.name);
    assert.ok(result.failures.some((failure) => entry.pattern.test(failure)), `${entry.name}: ${result.failures.join('; ')}`);
  }

  const exact = passingGateInput();
  exact.scrollHeight = 2000;
  assert.equal(evaluateGates(exact).ok, true);
});

test('qa-viewer custom character gate requires matching identity, zero counters, equal diagnostics and expected extensions', () => {
  const customInput = (): GateFixture => {
    const input = passingGateInput();
    input.diagnostics = {
      window: {
        schema: 'pxs-gen/viewer-diagnostics/1',
        bundleId: 'trial-hero',
        errorCount: 0,
        poseMissingCount: 0,
        overflowCount: 0,
        extensions: [],
      },
      script: '{}',
      equal: true,
    };
    input.requestedCharacter = { bundleId: 'trial-hero', extensions: [] };
    return input;
  };

  const clean = evaluateGates(customInput());
  assert.deepEqual(clean, { ok: true, failures: [] });
  assert.equal(qaViewerExitCode(clean), 0);

  const failingCases: Array<{ name: string; patch: (window: Record<string, unknown>, input: GateFixture) => void; pattern: RegExp }> = [
    { name: 'errorCount', patch: (window) => { window.errorCount = 8; }, pattern: /errorCount/ },
    { name: 'poseMissingCount', patch: (window) => { window.poseMissingCount = 2; }, pattern: /poseMissingCount/ },
    { name: 'overflowCount', patch: (window) => { window.overflowCount = 1; }, pattern: /overflowCount/ },
    { name: 'bundleId', patch: (window) => { window.bundleId = 'other'; }, pattern: /bundleId/ },
    { name: 'default wave fixture', patch: (window) => { window.extensions = ['wave']; }, pattern: /extensions/ },
    {
      name: 'equal',
      patch: (_window, input) => {
        if (input.diagnostics) input.diagnostics = { ...input.diagnostics, equal: false };
      },
      pattern: /diagnostics/,
    },
  ];
  for (const entry of failingCases) {
    const input = customInput();
    entry.patch(input.diagnostics!.window as Record<string, unknown>, input);
    const result = evaluateGates(input);
    assert.equal(result.ok, false, entry.name);
    assert.equal(qaViewerExitCode(result), 1, entry.name);
    assert.ok(result.failures.some((failure) => entry.pattern.test(failure)), `${entry.name}: ${result.failures.join('; ')}`);
  }

  const explicitExtension = customInput();
  explicitExtension.requestedCharacter = { bundleId: 'trial-hero', extensions: ['wave'] };
  explicitExtension.diagnostics = {
    ...explicitExtension.diagnostics!,
    window: {
      schema: 'pxs-gen/viewer-diagnostics/1',
      bundleId: 'trial-hero',
      errorCount: 0,
      poseMissingCount: 0,
      overflowCount: 0,
      extensions: ['wave'],
    },
  };
  assert.deepEqual(evaluateGates(explicitExtension), { ok: true, failures: [] });
  assert.equal(qaViewerExitCode(evaluateGates(explicitExtension)), 0);

  const missingExtension = customInput();
  missingExtension.requestedCharacter = { bundleId: 'trial-hero', extensions: ['wave'] };
  const missingResult = evaluateGates(missingExtension);
  assert.equal(missingResult.ok, false);
  assert.ok(missingResult.failures.some((failure) => /extensions/.test(failure)));

  const failingExplicit = customInput();
  failingExplicit.requestedCharacter = { bundleId: 'trial-hero', extensions: ['wave'] };
  failingExplicit.diagnostics = {
    ...failingExplicit.diagnostics!,
    window: {
      schema: 'pxs-gen/viewer-diagnostics/1',
      bundleId: 'trial-hero',
      errorCount: 3,
      poseMissingCount: 0,
      overflowCount: 0,
      extensions: ['wave'],
    },
  };
  const failingExplicitResult = evaluateGates(failingExplicit);
  assert.equal(failingExplicitResult.ok, false);
  assert.ok(failingExplicitResult.failures.some((failure) => /errorCount/.test(failure)));
});

test('qa-viewer no-flag showcase gate remains independent of requested-character counters', () => {
  const input = passingGateInput();
  input.diagnostics = {
    window: { schema: 'pxs-gen/viewer-diagnostics/1', errorCount: 8, poseMissingCount: 2, overflowCount: 3 },
    script: '{}',
    equal: true,
  };
  assert.equal(input.requestedCharacter, undefined);
  assert.deepEqual(evaluateGates(input), { ok: true, failures: [] });
});

test('qa-viewer custom character scenario ignores the default wave fixture and computes expected actions', () => {
  const starter = JSON.parse(
    readFileSync(join(REPO_ROOT, 'fixtures', 'starter-humanoid', 'character.json'), 'utf8'),
  ) as { id?: unknown; actionExtensions?: unknown };
  const wave = JSON.parse(readFileSync(join(FIXTURES, 'wave.json'), 'utf8')) as { id?: unknown; frames?: unknown };
  const noFlag = buildScenarioCharacter(starter, wave);
  assert.equal(noFlag.bundleId, 'starter-humanoid');
  assert.deepEqual(noFlag.extensions, ['wave']);
  assert.deepEqual(noFlag.explicit, { id: 'wave', frameCount: 4 });
  assert.equal(noFlag.actionCount, 29);

  const embedded = { id: 'custom_step', frames: [{ durationMs: 100 }, { durationMs: 120 }] };
  const cleanCharacter = { id: 'trial-hero', actionExtensions: [embedded] };
  const clean = buildScenarioCharacter(cleanCharacter, null);
  assert.equal(clean.bundleId, 'trial-hero');
  assert.equal(clean.explicit, null);
  assert.deepEqual(clean.extensions, ['custom_step']);
  assert.equal(clean.actionCount, 29);

  const cleanReport = {
    bundleId: 'trial-hero',
    extensions: ['custom_step'],
    actionCount: 29,
    errorCount: 0,
    poseMissingCount: 0,
    overflowCount: 0,
    perAction: { custom_step: { frameCount: 2 } },
  };
  assert.deepEqual(scenarioStageFailures(clean, 'character', cleanReport, ['custom_step']), []);
  const cleanInput: GateFixture = {
    ...passingGateInput(),
    diagnostics: { window: cleanReport, script: '{}', equal: true },
    requestedCharacter: { bundleId: 'trial-hero', extensions: ['custom_step'] },
  };
  const cleanResult = evaluateGates(cleanInput);
  assert.deepEqual(cleanResult, { ok: true, failures: [] });
  assert.equal(qaViewerExitCode(cleanResult), 0);

  const waveAttached = { ...cleanReport, extensions: ['custom_step', 'wave'], actionCount: 30 };
  const waveFailures = scenarioStageFailures(clean, 'character', waveAttached, ['custom_step']);
  assert.ok(waveFailures.some((failure) => /extensions/.test(failure)));
  assert.ok(waveFailures.some((failure) => /actions/.test(failure)));
  assert.ok(scenarioStageFailures(clean, 'character', cleanReport, []).some((failure) => /button/.test(failure)));
  assert.ok(
    scenarioStageFailures(clean, 'character', { ...cleanReport, perAction: { custom_step: { frameCount: 3 } } }, ['custom_step'])
      .some((failure) => /frames/.test(failure)),
  );
  const failingInput: GateFixture = {
    ...cleanInput,
    diagnostics: { window: { ...cleanReport, errorCount: 2 }, script: '{}', equal: true },
  };
  const failingResult = evaluateGates(failingInput);
  assert.equal(qaViewerExitCode(failingResult), 1);
  assert.ok(failingResult.failures.some((failure) => /errorCount/.test(failure)));

  const explicit = buildScenarioCharacter(cleanCharacter, { id: 'wave', frames: [{}, {}, {}, {}] });
  assert.deepEqual(explicit.extensions, ['custom_step', 'wave']);
  assert.deepEqual(explicit.explicit, { id: 'wave', frameCount: 4 });
  assert.equal(explicit.actionCount, 30);
  assert.deepEqual(scenarioStageFailures(explicit, 'character', cleanReport, ['custom_step']), []);
  const withExplicit = {
    ...cleanReport,
    extensions: ['custom_step', 'wave'],
    actionCount: 30,
    perAction: { custom_step: { frameCount: 2 }, wave: { frameCount: 4 } },
  };
  assert.deepEqual(scenarioStageFailures(explicit, 'with-extension', withExplicit, ['custom_step', 'wave']), []);
  assert.ok(scenarioStageFailures(explicit, 'with-extension', withExplicit, ['custom_step']).some((failure) => /button/.test(failure)));
  assert.ok(scenarioStageFailures(explicit, 'with-extension', cleanReport, ['custom_step', 'wave']).some((failure) => /extensions/.test(failure)));
  const explicitGateInput: GateFixture = {
    ...passingGateInput(),
    diagnostics: { window: withExplicit, script: '{}', equal: true },
    requestedCharacter: { bundleId: 'trial-hero', extensions: ['custom_step', 'wave'] },
  };
  assert.deepEqual(evaluateGates(explicitGateInput), { ok: true, failures: [] });
});

test('qa-viewer CLI reports usage errors with exit 2 without launching a browser', () => {
  for (const args of [[], ['--dist', 'dist'], ['--unknown'], ['--dist', 'dist', '--out', 'out', '--unknown'], ['--showcase-only']]) {
    const child = spawnSync(process.execPath, [SCRIPT, ...args], { cwd: REPO_ROOT, encoding: 'utf8' });
    assert.equal(child.status, 2, `${args.join(' ')}: ${child.stderr}`);
    assert.match(child.stderr, /qa-viewer:/);
  }
});
