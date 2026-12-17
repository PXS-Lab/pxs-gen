/**
 * Headless Viewer proof and gate script for pxs-gen/2.0.
 *
 * Starts the static viewer server on loopback, drives the real page over CDP
 * through the §7.7 scenarios, and writes screenshots plus machine diagnostics.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { PRESET_ACTION_IDS, canonicalStringify } from '../packages/protocol/src/index.ts';
import { createViewerServer } from '../packages/viewer/src/index.ts';
import { withMeasurementSession } from '../packages/viewer/scripts/measure-drop.mjs';
import type { MeasurementCdp } from '../packages/viewer/scripts/measure-drop.mjs';
import { SHOWCASE_SOURCES } from './generate-viewer-showcase.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const USAGE = 'Usage: node scripts/qa-viewer.ts --dist <dir> --out <dir> [--chrome <path>] [--port <n>] [--showcase-only] [--character <file>] [--extension <file>]';
const VIEWPORT = { width: 1400, height: 900, deviceScaleFactor: 1 } as const;
const MAX_SCROLL_HEIGHT = 2000;
const CHARACTER_FIXTURE = join(REPO_ROOT, 'fixtures', 'starter-humanoid', 'character.json');
const WAVE_FIXTURE = join(REPO_ROOT, 'packages', 'viewer', 'test', 'fixtures', 'wave.json');
const BAD_EXT_FIXTURE = join(REPO_ROOT, 'packages', 'viewer', 'test', 'fixtures', 'bad-ext.json');
const CHARACTER_ERROR_MESSAGE = "That file isn't a pxs-gen/2.0 character. Drop a character JSON, folder or ZIP.";
const EXTENSION_ERROR_MESSAGE = "That extension couldn't be loaded. The current character is unchanged.";
const SLOT_ABSENT_TITLE = 'Not present on this character';

export const ACTION_FRAME_IDS = ['idle', 'walk', 'attack_sword_1'] as const;
/** The six non-Whitebox showcase entries captured by --showcase-only. */
export const SHOWCASE_ONLY_IDS: readonly string[] = SHOWCASE_SOURCES
  .filter((entry) => entry.path !== null)
  .map((entry) => entry.id);

export class UsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UsageError';
  }
}

export interface QaViewerOptions {
  dist: string;
  out: string;
  chrome: string | null;
  port: number;
  showcaseOnly: boolean;
  character: string | null;
  extension: string | null;
}

export interface ScenarioStep {
  id: string;
  description: string;
}

export interface ConsoleNetworkReport {
  consoleErrors: string[];
  pageErrors: string[];
  httpErrors: string[];
}

export interface ViewerDiagnosticsReport {
  window: unknown;
  script: string | null;
  equal: boolean;
}

export interface RequestedCharacterExpectation {
  bundleId: string;
  extensions: readonly string[];
}

export interface ScenarioExtensionExpectation {
  id: string;
  frameCount: number;
}

export interface ScenarioCharacterExpectation {
  bundleId: string;
  embedded: readonly ScenarioExtensionExpectation[];
  explicit: ScenarioExtensionExpectation | null;
  extensions: readonly string[];
  actionCount: number;
}

export interface ScenarioReportView {
  bundleId?: unknown;
  extensions?: readonly string[];
  actionCount?: unknown;
  perAction?: Readonly<Record<string, { frameCount?: unknown } | undefined>>;
}

export interface GateInput {
  consoleNetwork: ConsoleNetworkReport;
  diagnostics: ViewerDiagnosticsReport | null;
  scrollHeight: number;
  captured: string[];
  expected: readonly string[];
  scenarioFailures?: readonly string[];
  requestedCharacter?: RequestedCharacterExpectation | null;
}

export interface GateResult {
  ok: boolean;
  failures: string[];
}

export function parseQaViewerArgs(argv: readonly string[]): QaViewerOptions {
  let dist: string | null = null;
  let out: string | null = null;
  let chrome: string | null = null;
  let port = 0;
  let showcaseOnly = false;
  let character: string | null = null;
  let extension: string | null = null;
  const seen = new Set<string>();
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index]!;
    if (flag === '--showcase-only') {
      if (seen.has(flag)) throw new UsageError(`duplicate flag ${flag}\n${USAGE}`);
      seen.add(flag);
      showcaseOnly = true;
      continue;
    }
    if (!['--dist', '--out', '--chrome', '--port', '--character', '--extension'].includes(flag)) {
      if (flag.startsWith('--')) throw new UsageError(`unknown option "${flag}"\n${USAGE}`);
      throw new UsageError(`unexpected argument "${flag}"\n${USAGE}`);
    }
    if (seen.has(flag)) throw new UsageError(`duplicate flag ${flag}\n${USAGE}`);
    seen.add(flag);
    const value = argv[index + 1];
    if (value === undefined || value.startsWith('--')) throw new UsageError(`missing value for ${flag}\n${USAGE}`);
    index += 1;
    if (flag === '--dist') dist = resolve(process.cwd(), value);
    else if (flag === '--out') out = resolve(process.cwd(), value);
    else if (flag === '--chrome') chrome = resolve(process.cwd(), value);
    else if (flag === '--character') character = resolve(process.cwd(), value);
    else if (flag === '--extension') extension = resolve(process.cwd(), value);
    else {
      const parsed = Number(value);
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 65535) {
        throw new UsageError(`--port must be an integer from 0 to 65535\n${USAGE}`);
      }
      port = parsed;
    }
  }
  if (dist === null) throw new UsageError(`missing required --dist\n${USAGE}`);
  if (out === null) throw new UsageError(`missing required --out\n${USAGE}`);
  return { dist, out, chrome, port, showcaseOnly, character, extension };
}

export function buildScenarioPlan(showcaseIds: readonly string[], showcaseOnly = false): ScenarioStep[] {
  const switcher: ScenarioStep[] = [
    { id: 'initial', description: 'initial showcase load (humanoid-64 idle playing)' },
    ...showcaseIds.map((id) => ({ id: `showcase-${id}`, description: `switch showcase to ${id}` })),
  ];
  if (showcaseOnly) return switcher;
  return [
    ...switcher,
    { id: 'zoom-6', description: 'zoom 6x' },
    { id: 'zoom-8', description: 'zoom 8x' },
    { id: 'facing-left', description: 'facing Left' },
    { id: 'compare-onion', description: 'compare Onion-skin' },
    { id: 'compare-side', description: 'compare Side-by-side' },
    { id: 'guides', description: 'guides on' },
    { id: 'slots', description: 'toggle one present and one absent slot' },
    { id: 'toast-invalid', description: 'drop invalid JSON (toast)' },
    { id: 'extensions', description: 'load wave.json + a character' },
    { id: 'toast-bad-extension', description: 'drop bad-ext.json (toast, character unchanged)' },
  ];
}

export function expectedScreenshots(showcaseIds: readonly string[], showcaseOnly = false): string[] {
  if (showcaseOnly) return showcaseIds.map((id) => `ui-${id}.png`);
  return [
    'ui-initial.png',
    ...showcaseIds.map((id) => `ui-showcase-${id}.png`),
    'ui-controls.png',
    'ui-compare-onion.png',
    'ui-compare-side.png',
    'ui-guides.png',
    'ui-slots.png',
    'ui-toast-invalid.png',
    ...ACTION_FRAME_IDS.map((id) => `action-frames-${id}.png`),
  ];
}

function sameIdList(actual: readonly string[], expected: readonly string[]): boolean {
  return actual.length === expected.length && actual.every((id, index) => id === expected[index]);
}

export function buildScenarioCharacter(
  character: { id?: unknown; actionExtensions?: unknown },
  extension: { id?: unknown; frames?: unknown } | null,
): ScenarioCharacterExpectation {
  const bundleId = typeof character.id === 'string' ? character.id : 'starter-humanoid';
  const embedded = Array.isArray(character.actionExtensions)
    ? character.actionExtensions.flatMap((entry) => {
        const record = entry as { id?: unknown; frames?: unknown } | null;
        const id = record?.id;
        if (typeof id !== 'string') return [];
        return [{ id, frameCount: Array.isArray(record?.frames) ? record.frames.length : 0 }];
      })
    : [];
  const explicit: ScenarioExtensionExpectation | null = extension === null
    ? null
    : {
        id: typeof extension.id === 'string' ? extension.id : 'wave',
        frameCount: Array.isArray(extension.frames) ? extension.frames.length : 4,
      };
  const extensionList = [...embedded, ...(explicit === null ? [] : [explicit])];
  return {
    bundleId,
    embedded,
    explicit,
    extensions: extensionList.map((entry) => entry.id),
    actionCount: PRESET_ACTION_IDS.length + extensionList.length,
  };
}

export function scenarioStageFailures(
  expectation: ScenarioCharacterExpectation,
  stage: 'character' | 'with-extension',
  report: ScenarioReportView | null,
  renderedButtons: readonly string[] | null = null,
): string[] {
  if (report === null) return [`${stage} diagnostics report missing`];
  const failures: string[] = [];
  if (report.bundleId !== expectation.bundleId) {
    failures.push(`${stage} bundleId must be ${expectation.bundleId}, got ${String(report.bundleId)}`);
  }
  const expectedExtensions = stage === 'character'
    ? expectation.embedded
    : [...expectation.embedded, ...(expectation.explicit === null ? [] : [expectation.explicit])];
  const extensionIds = expectedExtensions.map((entry) => entry.id);
  const actualExtensions = report.extensions ?? [];
  if (!sameIdList(actualExtensions, extensionIds)) {
    failures.push(`${stage} extensions must be [${extensionIds.join(', ')}], got [${actualExtensions.join(', ')}]`);
  }
  const expectedActionCount = stage === 'character'
    ? PRESET_ACTION_IDS.length + expectation.embedded.length
    : expectation.actionCount;
  if (report.actionCount !== expectedActionCount) {
    failures.push(`${stage} must expose ${expectedActionCount} actions, got ${String(report.actionCount)}`);
  }
  for (const entry of expectedExtensions) {
    const frameCount = report.perAction?.[entry.id]?.frameCount;
    if (frameCount !== entry.frameCount) {
      failures.push(`${stage} extension ${entry.id} must expose ${entry.frameCount} frames, got ${String(frameCount)}`);
    }
  }
  if (renderedButtons !== null) {
    for (const id of extensionIds) {
      if (!renderedButtons.includes(id)) failures.push(`${stage} action button ${id} must be rendered`);
    }
  }
  return failures;
}

function requestedSnapshotFailures(
  report: ViewerDiagnosticsSnapshot | null,
  expectation: RequestedCharacterExpectation,
): string[] {
  if (report === null) return ['requested character snapshot missing'];
  const failures: string[] = [];
  if (report.bundleId !== expectation.bundleId) {
    failures.push(`requested character bundleId must be ${expectation.bundleId}, got ${String(report.bundleId)}`);
  }
  if (report.errorCount !== 0) {
    failures.push(`requested character errorCount must be 0, got ${String(report.errorCount)}`);
  }
  if (report.poseMissingCount !== 0) {
    failures.push(`requested character poseMissingCount must be 0, got ${String(report.poseMissingCount)}`);
  }
  if (report.overflowCount !== 0) {
    failures.push(`requested character overflowCount must be 0, got ${String(report.overflowCount)}`);
  }
  const extensions = report.extensions ?? [];
  if (!sameIdList(extensions, expectation.extensions)) {
    failures.push(`requested character extensions must be [${expectation.extensions.join(', ')}], got [${extensions.join(', ')}]`);
  }
  return failures;
}

export function qaViewerExitCode(result: GateResult): number {
  return result.ok ? 0 : 1;
}

export function evaluateGates(input: GateInput): GateResult {
  const failures: string[] = [];
  const { consoleErrors, pageErrors, httpErrors } = input.consoleNetwork;
  if (consoleErrors.length > 0) failures.push(`consoleErrors: ${consoleErrors.length}`);
  if (pageErrors.length > 0) failures.push(`pageErrors: ${pageErrors.length}`);
  if (httpErrors.length > 0) failures.push(`httpErrors: ${httpErrors.length}`);
  if (input.diagnostics === null) {
    failures.push('diagnostics report missing');
    if (input.requestedCharacter) failures.push('requested character snapshot missing');
  } else {
    if (!input.diagnostics.equal) failures.push('diagnostics window and script content differ');
    if (input.diagnostics.window === null) failures.push('diagnostics window object is missing');
    if (typeof input.diagnostics.script !== 'string') failures.push('diagnostics hidden script is missing');
    if (input.requestedCharacter) {
      for (const failure of requestedSnapshotFailures(
        input.diagnostics.window as ViewerDiagnosticsSnapshot | null,
        input.requestedCharacter,
      )) failures.push(failure);
    }
  }
  if (!Number.isFinite(input.scrollHeight) || input.scrollHeight <= 0 || input.scrollHeight > MAX_SCROLL_HEIGHT) {
    failures.push(`scrollHeight ${input.scrollHeight} exceeds ${MAX_SCROLL_HEIGHT}`);
  }
  const captured = new Set(input.captured);
  for (const name of input.expected) {
    if (!captured.has(name)) failures.push(`missing screenshot: ${name}`);
  }
  for (const failure of input.scenarioFailures ?? []) failures.push(failure);
  return { ok: failures.length === 0, failures };
}

interface EvaluateResponse {
  result?: { value?: unknown };
  exceptionDetails?: { text?: string; exception?: { description?: string } };
}

interface ScreenshotResponse {
  data?: string;
}

interface DocumentResponse {
  root?: { nodeId?: number };
}

interface QueryResponse {
  nodeId?: number;
}

interface ConsoleApiEvent {
  type?: string;
  args?: Array<{ value?: unknown; description?: string }>;
}

interface ExceptionThrownEvent {
  exceptionDetails?: { text?: string; exception?: { description?: string } };
}

interface ResponseReceivedEvent {
  response?: { url?: string; status?: number };
}

interface StageGeometry {
  width: number;
  height: number;
  styleWidth: string;
  styleHeight: string;
}

interface ViewerDiagnosticsSnapshot {
  schema?: string;
  bundleId?: string | null;
  contentHash?: string | null;
  source?: string | null;
  extensions?: string[];
  actionCount?: number;
  frameCount?: number;
  errorCount?: number;
  warningCount?: number;
  poseMissingCount?: number;
  overflowCount?: number;
  perAction?: Record<string, { frameCount: number }>;
}

interface ViewerPageState {
  report: ViewerDiagnosticsSnapshot | null;
  bundleId: string | null;
  status: string | null;
  deckStatus: string | null;
  extensionIds: string | null;
  pendingExtensions: string | null;
  toast: string | null;
  playPressed: string | null;
  playLabel: string | null;
  zoom: string | null;
  speed: string | null;
  facing: string | null;
  compare: string | null;
  whitebox: boolean;
}

interface SlotProbe {
  present: string | null;
  absent: string | null;
  absentDisabled: boolean;
  absentTitle: string | null;
  beforeHash: string | null;
}

interface SlotAfterProbe {
  checked: boolean | null;
  afterHash: string | null;
  toast: string | null;
}

interface ActionFrameProbe {
  frameCount: number;
  width: number;
  height: number;
  dataUrl: string;
}

interface DiagnosticsSnapshot {
  window: ViewerDiagnosticsSnapshot | null;
  script: string | null;
  scrollHeight: number;
}

const PAGE_STATE_EXPRESSION = `(() => {
  const report = window.__PXS_VIEWER_DIAGNOSTICS__ ?? null;
  const toast = document.getElementById('toast');
  return {
    report,
    bundleId: document.getElementById('bundle-id')?.textContent ?? null,
    status: document.getElementById('status')?.textContent ?? null,
    deckStatus: document.querySelector('.deck-status')?.textContent ?? null,
    extensionIds: document.getElementById('extension-ids')?.textContent ?? null,
    pendingExtensions: document.getElementById('pending-extensions')?.textContent ?? null,
    toast: toast && !toast.hidden ? toast.textContent ?? null : null,
    playPressed: document.getElementById('deck-play')?.getAttribute('aria-pressed') ?? null,
    playLabel: document.getElementById('deck-play')?.textContent ?? null,
    zoom: document.getElementById('zoom-select')?.value ?? null,
    speed: document.getElementById('deck-speed')?.value ?? null,
    facing: document.getElementById('facing-select')?.value ?? null,
    compare: document.getElementById('compare-select')?.value ?? null,
    whitebox: document.getElementById('whitebox-toggle')?.checked === true,
  };
})()`;

async function setWhiteboxChecked(cdp: MeasurementCdp, checked: boolean): Promise<void> {
  await evaluate<boolean>(cdp, `(() => {
    const input = document.getElementById('whitebox-toggle');
    if (!input) throw new Error('missing #whitebox-toggle');
    input.checked = ${checked ? 'true' : 'false'};
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
}

async function evaluate<T>(cdp: MeasurementCdp, expression: string): Promise<T> {
  const response = await cdp.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  }) as EvaluateResponse;
  if (response.exceptionDetails) {
    const description = response.exceptionDetails.exception?.description
      ?? response.exceptionDetails.text
      ?? 'unknown evaluation error';
    throw new Error(`page evaluation failed: ${description}`);
  }
  return response.result?.value as T;
}

async function waitFor<T>(
  cdp: MeasurementCdp,
  expression: string,
  predicate: (value: T) => boolean,
  description: string,
  timeoutMs = 10_000,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  let last: T | undefined;
  while (Date.now() < deadline) {
    last = await evaluate<T>(cdp, expression);
    if (predicate(last)) return last;
    await delay(50);
  }
  throw new Error(`timed out waiting for ${description}: ${JSON.stringify(last)}`);
}

function consoleErrorText(event: ConsoleApiEvent): string {
  const args = event.args ?? [];
  const text = args.map((arg) => {
    if (typeof arg.value === 'string') return arg.value;
    if (arg.value !== undefined) return JSON.stringify(arg.value);
    return arg.description ?? '';
  }).join(' ').trim();
  return text.length > 0 ? text : 'console.error';
}

async function captureScreenshot(
  cdp: MeasurementCdp,
  outDir: string,
  name: string,
  captured: string[],
): Promise<void> {
  const response = await cdp.send('Page.captureScreenshot', { format: 'png' }) as ScreenshotResponse;
  if (typeof response.data !== 'string' || response.data.length === 0) {
    throw new Error(`empty screenshot: ${name}`);
  }
  writeFileSync(join(outDir, name), Buffer.from(response.data, 'base64'));
  captured.push(name);
}

async function setSelectValue(cdp: MeasurementCdp, id: string, value: string): Promise<void> {
  await evaluate<boolean>(cdp, `(() => {
    const select = document.getElementById(${JSON.stringify(id)});
    if (!select) throw new Error('missing #' + ${JSON.stringify(id)});
    select.value = ${JSON.stringify(value)};
    select.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
}

async function setInputFiles(cdp: MeasurementCdp, selector: string, files: readonly string[]): Promise<void> {
  const documentNode = await cdp.send('DOM.getDocument', { depth: 1 }) as DocumentResponse;
  const rootNodeId = documentNode.root?.nodeId;
  if (typeof rootNodeId !== 'number') throw new Error(`cannot resolve document root for ${selector}`);
  const queried = await cdp.send('DOM.querySelector', { nodeId: rootNodeId, selector }) as QueryResponse;
  if (typeof queried.nodeId !== 'number' || queried.nodeId === 0) {
    throw new Error(`viewer page is missing ${selector}`);
  }
  await cdp.send('DOM.setFileInputFiles', { nodeId: queried.nodeId, files: [...files] });
}

async function dropFilesInPage(
  cdp: MeasurementCdp,
  files: readonly { name: string; text: string }[],
): Promise<void> {
  const payload = JSON.stringify(files);
  await evaluate<boolean>(cdp, `(() => {
    const files = ${payload};
    const transfer = new DataTransfer();
    for (const file of files) {
      transfer.items.add(new File([file.text], file.name, { type: 'application/json' }));
    }
    const zone = document.getElementById('drop-zone');
    if (!zone) throw new Error('missing #drop-zone');
    zone.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer }));
    return true;
  })()`);
}

async function readStage(cdp: MeasurementCdp): Promise<StageGeometry> {
  return evaluate<StageGeometry>(cdp, `(() => {
    const canvas = document.querySelector('canvas.deck-stage');
    if (!canvas) return { width: 0, height: 0, styleWidth: '', styleHeight: '' };
    return {
      width: canvas.width,
      height: canvas.height,
      styleWidth: canvas.style.width,
      styleHeight: canvas.style.height,
    };
  })()`);
}

async function runScenarios(cdp: MeasurementCdp, serverUrl: string, options: QaViewerOptions): Promise<number> {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const httpErrors: string[] = [];
  const captured: string[] = [];
  const scenarioFailures: string[] = [];
  const showcaseIds = options.showcaseOnly ? SHOWCASE_ONLY_IDS : SHOWCASE_SOURCES.map((entry) => entry.id);
  const outDir = options.out;
  const requestedMode = options.character !== null || options.extension !== null;
  const characterFixture = options.character ?? CHARACTER_FIXTURE;
  const extensionFixture = options.extension ?? (requestedMode ? null : WAVE_FIXTURE);

  const check = (condition: boolean, message: string): void => {
    if (!condition) scenarioFailures.push(message);
  };
  const readState = (): Promise<ViewerPageState> => evaluate<ViewerPageState>(cdp, PAGE_STATE_EXPRESSION);
  const waitState = (
    predicate: (state: ViewerPageState) => boolean,
    description: string,
  ): Promise<ViewerPageState> => waitFor(cdp, PAGE_STATE_EXPRESSION, predicate, description);

  cdp.on('Runtime.consoleAPICalled', (params) => {
    const event = params as ConsoleApiEvent;
    if (event.type !== 'error') return;
    consoleErrors.push(consoleErrorText(event));
  });
  cdp.on('Runtime.exceptionThrown', (params) => {
    const event = params as ExceptionThrownEvent;
    pageErrors.push(
      event.exceptionDetails?.exception?.description
        ?? event.exceptionDetails?.text
        ?? 'uncaught page exception',
    );
  });
  cdp.on('Network.responseReceived', (params) => {
    const event = params as ResponseReceivedEvent;
    const status = event.response?.status ?? 0;
    if (status >= 400) httpErrors.push(`${status} ${event.response?.url ?? 'unknown'}`);
  });

  let snapshot: DiagnosticsSnapshot = { window: null, script: null, scrollHeight: 0 };
  let requestedCharacter: RequestedCharacterExpectation | null = null;

  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: VIEWPORT.width,
      height: VIEWPORT.height,
      deviceScaleFactor: VIEWPORT.deviceScaleFactor,
      mobile: false,
    });
    const loaded = cdp.once('Page.loadEventFired');
    await cdp.send('Page.navigate', { url: serverUrl });
    await loaded;

    // 1. Initial load: auto-loaded humanoid-64 with idle playing.
    const initial = await waitState(
      (state) => state.report !== null
        && state.report.bundleId === 'humanoid-64'
        && state.report.source === 'showcase'
        && state.bundleId === 'humanoid-64'
        && state.status === 'Loaded',
      'initial showcase load',
    );
    check(initial.report?.schema === 'pxs-gen/viewer-diagnostics/1', 'initial diagnostics schema mismatch');
    check(initial.deckStatus?.startsWith('idle · ') === true, `initial action must be idle, got ${initial.deckStatus}`);
    check(initial.playPressed === 'true' && initial.playLabel === 'Pause', 'initial idle must be auto-playing');
    const initialStage = await readStage(cdp);
    check(initialStage.width === 256 && initialStage.height === 256, `initial stage must be 256x256, got ${initialStage.width}x${initialStage.height}`);
    const faviconStatus = await evaluate<number>(cdp, "fetch('/favicon.ico').then((response) => response.status)");
    check(faviconStatus === 204, `GET /favicon.ico must return 204, got ${faviconStatus}`);
    if (!options.showcaseOnly) await captureScreenshot(cdp, outDir, 'ui-initial.png', captured);

    // 2. Switch through every SHOWCASE_ENTRIES entry (six non-Whitebox entries in showcase-only mode).
    const showcaseEntries = options.showcaseOnly
      ? SHOWCASE_SOURCES.filter((entry) => entry.path !== null)
      : SHOWCASE_SOURCES;
    for (const entry of showcaseEntries) {
      await setSelectValue(cdp, 'showcase-select', entry.id);
      const state = await waitState(
        (candidate) => candidate.report !== null
          && candidate.report.bundleId === entry.id
          && candidate.bundleId === entry.id
          && candidate.status === 'Loaded',
        `showcase ${entry.id}`,
      );
      check(state.report?.source === 'showcase', `showcase ${entry.id} must report source showcase`);
      const screenshot = options.showcaseOnly ? `ui-${entry.id}.png` : `ui-showcase-${entry.id}.png`;
      await captureScreenshot(cdp, outDir, screenshot, captured);
    }

    if (!options.showcaseOnly) {

    // 3. Zoom 6x and 8x changes the canvas backing size only.
    await setSelectValue(cdp, 'zoom-select', '6');
    let state = await readState();
    let stage = await readStage(cdp);
    check(state.zoom === '6', `zoom select must read 6, got ${state.zoom}`);
    check(stage.width === 384 && stage.height === 384, `6x stage must be 384x384, got ${stage.width}x${stage.height}`);
    await setSelectValue(cdp, 'zoom-select', '8');
    state = await readState();
    stage = await readStage(cdp);
    check(state.zoom === '8', `zoom select must read 8, got ${state.zoom}`);
    check(stage.width === 512 && stage.height === 512, `8x stage must be 512x512, got ${stage.width}x${stage.height}`);

    // 4. Facing Left.
    await setSelectValue(cdp, 'facing-select', 'w');
    state = await waitState((candidate) => candidate.facing === 'w' && candidate.status === 'Loaded', 'facing Left');
    check(state.report !== null, 'facing change must keep diagnostics published');
    await captureScreenshot(cdp, outDir, 'ui-controls.png', captured);

    // 5. Compare Onion-skin and Side-by-side.
    await setSelectValue(cdp, 'compare-select', 'onion-skin');
    state = await readState();
    stage = await readStage(cdp);
    check(state.compare === 'onion-skin', 'compare select must read onion-skin');
    check(stage.width === 512 && stage.height === 512, `onion-skin stage must be 512x512, got ${stage.width}x${stage.height}`);
    await captureScreenshot(cdp, outDir, 'ui-compare-onion.png', captured);

    await setSelectValue(cdp, 'compare-select', 'side-by-side');
    state = await readState();
    stage = await readStage(cdp);
    check(state.compare === 'side-by-side', 'compare select must read side-by-side');
    check(stage.width === 1024 && stage.height === 512, `side-by-side stage must be 1024x512, got ${stage.width}x${stage.height}`);
    await captureScreenshot(cdp, outDir, 'ui-compare-side.png', captured);

    // 6. Guides on.
    await evaluate<boolean>(cdp, `(() => {
      for (const id of ['guide-grid', 'guide-ground', 'guide-body']) {
        const input = document.getElementById(id);
        if (!input) throw new Error('missing #' + id);
        input.checked = true;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }
      return true;
    })()`);
    const overlays = await evaluate<{ grid: boolean; ground: boolean; body: boolean }>(cdp, `(() => ({
      grid: document.querySelector('.guide-grid-lines')?.hidden === false,
      ground: document.querySelector('.guide-ground-line')?.hidden === false,
      body: document.querySelector('.guide-body-box')?.hidden === false,
    }))()`);
    check(overlays.grid && overlays.ground && overlays.body, 'all three guides must be visible');
    await captureScreenshot(cdp, outDir, 'ui-guides.png', captured);

    // 7. Toggle one present slot and drive the Whitebox checkbox; rebuilds keep zoom, speed and stage geometry.
    await setSelectValue(cdp, 'deck-speed', '2');
    state = await readState();
    stage = await readStage(cdp);
    check(state.zoom === '8', `zoom must be 8 before slot toggle, got ${state.zoom}`);
    check(state.speed === '2', `speed must be 2 before slot toggle, got ${state.speed}`);
    check(state.deckStatus?.endsWith('· 2x') === true, `status must report 2x, got ${state.deckStatus}`);
    check(stage.width === 1024 && stage.height === 512, `stage must be 1024x512 before slot toggle, got ${stage.width}x${stage.height}`);
    const slotsInfo = await evaluate<SlotProbe>(cdp, `(() => {
      const inputs = [...document.querySelectorAll('#slot-list input[type="checkbox"]')];
      const present = inputs.find((input) => !input.disabled) ?? null;
      const absent = inputs.find((input) => input.disabled) ?? null;
      const beforeHash = window.__PXS_VIEWER_DIAGNOSTICS__?.contentHash ?? null;
      if (present) {
        present.checked = !present.checked;
        present.dispatchEvent(new Event('change', { bubbles: true }));
      }
      return {
        present: present ? present.dataset.slot ?? null : null,
        absent: absent ? absent.dataset.slot ?? null : null,
        absentDisabled: absent ? absent.disabled : false,
        absentTitle: absent ? absent.title : null,
        beforeHash,
      };
    })()`);
    const slotAfter = await evaluate<SlotAfterProbe>(cdp, `(() => {
      const inputs = [...document.querySelectorAll('#slot-list input[type="checkbox"]')];
      const present = inputs.find((input) => input.dataset.slot === ${JSON.stringify(slotsInfo.present)});
      const report = window.__PXS_VIEWER_DIAGNOSTICS__ ?? null;
      const toast = document.getElementById('toast');
      return {
        checked: present ? present.checked : null,
        afterHash: report?.contentHash ?? null,
        toast: toast && !toast.hidden ? toast.textContent : null,
      };
    })()`);
    check(slotsInfo.present !== null, 'one present slot checkbox must be enabled');
    check(slotAfter.checked === false, 'present slot checkbox must toggle off');
    check(
      slotAfter.afterHash !== null && slotAfter.afterHash !== slotsInfo.beforeHash,
      'slot toggle must republish diagnostics',
    );
    check(slotsInfo.absent !== null && slotsInfo.absentDisabled, 'one absent slot checkbox must be disabled');
    check(
      slotsInfo.absentTitle === SLOT_ABSENT_TITLE,
      `absent slot title must be "${SLOT_ABSENT_TITLE}", got ${String(slotsInfo.absentTitle)}`,
    );
    state = await readState();
    stage = await readStage(cdp);
    check(state.zoom === '8', `slot toggle must preserve zoom 8, got ${state.zoom}`);
    check(state.speed === '2', `slot toggle must preserve speed 2, got ${state.speed}`);
    check(state.deckStatus?.endsWith('· 2x') === true, `slot toggle status must report 2x, got ${state.deckStatus}`);
    check(stage.width === 1024 && stage.height === 512, `slot toggle must preserve 1024x512 stage, got ${stage.width}x${stage.height}`);

    const slotListView = await evaluate<{ top: number; bottom: number; viewport: number }>(cdp, `(() => {
      const list = document.getElementById('slot-list');
      if (!list) throw new Error('missing #slot-list');
      list.scrollIntoView({ block: 'center', inline: 'nearest' });
      const rect = list.getBoundingClientRect();
      return { top: rect.top, bottom: rect.bottom, viewport: window.innerHeight };
    })()`);
    check(
      slotListView.top >= 0 && slotListView.bottom <= slotListView.viewport,
      `slot list must be inside the viewport, got ${slotListView.top}..${slotListView.bottom} of ${slotListView.viewport}`,
    );
    await captureScreenshot(cdp, outDir, 'ui-slots.png', captured);
    await evaluate<boolean>(cdp, '(() => { window.scrollTo(0, 0); return true; })()');

    await setWhiteboxChecked(cdp, true);
    const whiteboxOn = await readState();
    check(whiteboxOn.whitebox === true, 'Whitebox checkbox must be checked after toggle');
    check(
      whiteboxOn.report !== null && whiteboxOn.report.contentHash !== slotAfter.afterHash,
      'Whitebox toggle must recompile and republish diagnostics',
    );
    check(whiteboxOn.zoom === '8', `Whitebox toggle must preserve zoom 8, got ${whiteboxOn.zoom}`);
    check(whiteboxOn.speed === '2', `Whitebox toggle must preserve speed 2, got ${whiteboxOn.speed}`);
    check(whiteboxOn.deckStatus?.endsWith('· 2x') === true, `Whitebox status must report 2x, got ${whiteboxOn.deckStatus}`);
    stage = await readStage(cdp);
    check(stage.width === 1024 && stage.height === 512, `Whitebox toggle must preserve 1024x512 stage, got ${stage.width}x${stage.height}`);

    await setWhiteboxChecked(cdp, false);
    const whiteboxOff = await readState();
    check(whiteboxOff.whitebox === false, 'Whitebox checkbox must clear after toggle off');
    check(
      whiteboxOff.report !== null && whiteboxOff.report.contentHash === slotAfter.afterHash,
      'Whitebox toggle off must restore the slot-toggled character',
    );
    check(whiteboxOff.zoom === '8' && whiteboxOff.speed === '2', `Whitebox off must preserve zoom/speed, got ${whiteboxOff.zoom}/${whiteboxOff.speed}`);
    stage = await readStage(cdp);
    check(stage.width === 1024 && stage.height === 512, `Whitebox off must preserve 1024x512 stage, got ${stage.width}x${stage.height}`);

    // 8. Invalid JSON drop shows the character toast and preserves state.
    const beforeInvalid = await readState();
    await dropFilesInPage(cdp, [{
      name: 'broken.json',
      text: '{"schemaVersion":"pxs-gen/2.0","id":',
    }]);
    const invalidState = await waitState(
      (candidate) => candidate.toast === CHARACTER_ERROR_MESSAGE,
      'invalid drop toast',
    );
    check(invalidState.bundleId === beforeInvalid.bundleId, 'invalid drop must preserve the loaded bundle');
    check(
      invalidState.report?.contentHash === beforeInvalid.report?.contentHash,
      'invalid drop must preserve the compiled character',
    );
    await captureScreenshot(cdp, outDir, 'ui-toast-invalid.png', captured);

    // 9. Load the requested character (or starter fixture) and the explicit/default extension through the file inputs.
    const starter = JSON.parse(readFileSync(characterFixture, 'utf8')) as {
      id?: unknown;
      actionExtensions?: unknown;
    };
    const extension = extensionFixture === null
      ? null
      : JSON.parse(readFileSync(extensionFixture, 'utf8')) as { id?: unknown; frames?: unknown };
    const scenario = buildScenarioCharacter(starter, extension);
    const characterId = scenario.bundleId;
    const embeddedExtensions = scenario.embedded.map((entry) => entry.id);
    await setInputFiles(cdp, '#file-input', [characterFixture]);
    const loadedCharacter = await waitState(
      (candidate) => candidate.report !== null
        && candidate.report.bundleId === characterId
        && candidate.bundleId === characterId
        && candidate.report.source === 'file'
        && candidate.status === 'Loaded',
      `load character ${characterId}`,
    );
    const embeddedDom = await evaluate<string[]>(cdp, `(() => ${JSON.stringify(embeddedExtensions)}.filter((id) => document.querySelector('[data-action-id="' + id + '"]') !== null))()`);
    for (const failure of scenarioStageFailures(scenario, 'character', loadedCharacter.report, embeddedDom)) {
      scenarioFailures.push(failure);
    }
    if (options.character !== null && options.extension === null) {
      for (const failure of requestedSnapshotFailures(loadedCharacter.report, {
        bundleId: characterId,
        extensions: embeddedExtensions,
      })) {
        scenarioFailures.push(failure);
      }
    }
    if (scenario.explicit !== null) {
      const extensionId = scenario.explicit.id;
      await setInputFiles(cdp, '#extension-input', [extensionFixture!]);
      const withExtension = await waitState(
        (candidate) => candidate.report !== null
          && candidate.report.bundleId === characterId
          && candidate.bundleId === characterId
          && candidate.status === 'Loaded'
          && (candidate.report.extensions ?? []).includes(extensionId)
          && (candidate.extensionIds ?? '').includes(extensionId),
        `attach ${extensionId} extension`,
      );
      const extensionDom = await evaluate<{ buttons: string[]; count: number }>(cdp, `(() => {
        const ids = ${JSON.stringify(scenario.extensions)};
        return {
          buttons: ids.filter((id) => document.querySelector('[data-action-id="' + id + '"]') !== null),
          count: window.__PXS_VIEWER_DIAGNOSTICS__?.actionCount ?? 0,
        };
      })()`);
      for (const failure of scenarioStageFailures(scenario, 'with-extension', withExtension.report, extensionDom.buttons)) {
        scenarioFailures.push(failure);
      }
      check(
        extensionDom.count === scenario.actionCount,
        `${extensionId} extension action count must be ${scenario.actionCount}, got ${extensionDom.count}`,
      );
    }

    // 10. Drop bad-ext.json: extension toast, current character unchanged.
    const beforeBad = await readState();
    await dropFilesInPage(cdp, [{ name: 'bad-ext.json', text: readFileSync(BAD_EXT_FIXTURE, 'utf8') }]);
    const badState = await waitState(
      (candidate) => candidate.toast === EXTENSION_ERROR_MESSAGE,
      'bad extension toast',
    );
    check(badState.bundleId === beforeBad.bundleId, 'bad extension must not change the loaded bundle');
    check(
      badState.extensionIds === beforeBad.extensionIds,
      'bad extension must not change listed extension ids',
    );
    check(
      (badState.report?.extensions ?? []).join(',') === (beforeBad.report?.extensions ?? []).join(','),
      'bad extension must not change diagnostics extensions',
    );
    const keepExtensionId = scenario.explicit?.id ?? embeddedExtensions[0] ?? null;
    if (keepExtensionId !== null) {
      const extensionStill = await evaluate<boolean>(cdp, `document.querySelector('[data-action-id="' + ${JSON.stringify(keepExtensionId)} + '"]') !== null`);
      check(extensionStill, `${keepExtensionId} action must remain after a rejected extension drop`);
    }

    // 11. Action frame strips at 8x for idle, walk and attack_sword_1.
    await setSelectValue(cdp, 'compare-select', 'off');
    await setSelectValue(cdp, 'facing-select', 'e');
    await setSelectValue(cdp, 'zoom-select', '8');
    stage = await readStage(cdp);
    check(stage.width === 512 && stage.height === 512, `action frame stage must be 512x512, got ${stage.width}x${stage.height}`);
    for (const actionId of ACTION_FRAME_IDS) {
      const probe = await evaluate<ActionFrameProbe>(cdp, `(() => {
        const actionId = ${JSON.stringify(actionId)};
        const report = window.__PXS_VIEWER_DIAGNOSTICS__;
        const frameCount = report?.perAction?.[actionId]?.frameCount ?? 0;
        const button = document.querySelector('[data-action-id="' + actionId + '"]');
        const canvas = document.querySelector('canvas.deck-stage');
        if (!button || !canvas) throw new Error('missing action button or stage canvas for ' + actionId);
        const play = document.getElementById('deck-play');
        if (play && play.getAttribute('aria-pressed') === 'true') play.click();
        button.click();
        const restart = document.getElementById('deck-restart');
        if (restart) restart.click();
        if (canvas.width !== 512 || canvas.height !== 512) {
          throw new Error('stage must be 512x512 at 8x, got ' + canvas.width + 'x' + canvas.height);
        }
        const tile = 512;
        const strip = document.createElement('canvas');
        strip.width = tile * frameCount;
        strip.height = tile;
        const stripContext = strip.getContext('2d');
        if (!stripContext) throw new Error('missing 2d context');
        stripContext.imageSmoothingEnabled = false;
        const step = document.getElementById('deck-step');
        for (let index = 0; index < frameCount; index += 1) {
          stripContext.drawImage(canvas, 0, 0, canvas.width, canvas.height, index * tile, 0, tile, tile);
          if (index < frameCount - 1 && step) step.click();
        }
        return { frameCount, width: strip.width, height: strip.height, dataUrl: strip.toDataURL('image/png') };
      })()`);
      check(probe.frameCount > 0, `action ${actionId} must have at least one frame`);
      const prefix = 'data:image/png;base64,';
      check(probe.dataUrl.startsWith(prefix), `action ${actionId} strip must be a PNG data URL`);
      if (probe.frameCount > 0 && probe.dataUrl.startsWith(prefix)) {
        const name = `action-frames-${actionId}.png`;
        writeFileSync(join(outDir, name), Buffer.from(probe.dataUrl.slice(prefix.length), 'base64'));
        captured.push(name);
      }
    }

    // 12. Leave the final machine-diagnostics snapshot on the requested character or the clean showcase.
    if (requestedMode) {
      if (options.extension === null) {
        await evaluate<boolean>(cdp, `(() => {
          const input = document.getElementById('file-input');
          if (input) input.value = '';
          return true;
        })()`);
        await setInputFiles(cdp, '#file-input', [characterFixture]);
        const finalCharacter = await waitState(
          (candidate) => candidate.report !== null
            && candidate.report.bundleId === characterId
            && candidate.bundleId === characterId
            && candidate.report.source === 'file'
            && candidate.status === 'Loaded'
            && sameIdList(candidate.report.extensions ?? [], embeddedExtensions),
          'final requested character reload',
        );
        for (const failure of scenarioStageFailures(scenario, 'character', finalCharacter.report)) {
          scenarioFailures.push(failure);
        }
        requestedCharacter = { bundleId: characterId, extensions: embeddedExtensions };
      } else if (scenario.explicit !== null) {
        const extensionId = scenario.explicit.id;
        const finalCharacter = await waitState(
          (candidate) => candidate.report !== null
            && candidate.report.bundleId === characterId
            && candidate.bundleId === characterId
            && candidate.status === 'Loaded'
            && (candidate.report.extensions ?? []).includes(extensionId)
            && (candidate.extensionIds ?? '').includes(extensionId),
          'final requested character reload',
        );
        for (const failure of scenarioStageFailures(scenario, 'with-extension', finalCharacter.report)) {
          scenarioFailures.push(failure);
        }
        requestedCharacter = { bundleId: characterId, extensions: scenario.extensions };
      }
    } else {
      await setSelectValue(cdp, 'showcase-select', showcaseIds[0]!);
      const finalState = await waitState(
        (candidate) => candidate.report !== null
          && candidate.report.bundleId === showcaseIds[0]
          && candidate.report.source === 'showcase'
          && candidate.bundleId === showcaseIds[0]
          && candidate.status === 'Loaded',
        'final clean showcase reload',
      );
      check(finalState.report?.actionCount === 28, `final showcase must expose 28 actions, got ${finalState.report?.actionCount}`);
      check(finalState.report?.errorCount === 0, `final showcase must have 0 errors, got ${finalState.report?.errorCount}`);
      check(finalState.report?.warningCount === 0, `final showcase must have 0 warnings, got ${finalState.report?.warningCount}`);
      check(finalState.report?.poseMissingCount === 0, `final showcase must have 0 pose warnings, got ${finalState.report?.poseMissingCount}`);
      check(finalState.report?.overflowCount === 0, `final showcase must have 0 overflow errors, got ${finalState.report?.overflowCount}`);
      check((finalState.report?.extensions ?? []).length === 0, 'final showcase must have no extensions');
    }
    }
  } catch (error) {
    scenarioFailures.push(error instanceof Error ? error.message : String(error));
  }

  try {
    snapshot = await evaluate<DiagnosticsSnapshot>(cdp, `(() => {
      const win = window.__PXS_VIEWER_DIAGNOSTICS__ ?? null;
      const script = document.getElementById('pxs-viewer-diagnostics');
      return {
        window: win,
        script: script ? script.textContent : null,
        scrollHeight: document.documentElement.scrollHeight,
      };
    })()`);
  } catch (error) {
    scenarioFailures.push(`diagnostics snapshot failed: ${error instanceof Error ? error.message : String(error)}`);
  }

  let equal = false;
  if (snapshot.window !== null && typeof snapshot.script === 'string') {
    try {
      equal = canonicalStringify(snapshot.window) === snapshot.script;
    } catch {
      equal = false;
    }
  }
  const consoleNetwork: ConsoleNetworkReport = { consoleErrors, pageErrors, httpErrors };
  const diagnostics: ViewerDiagnosticsReport = {
    window: snapshot.window,
    script: snapshot.script,
    equal,
  };
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'console-network.json'), `${JSON.stringify(consoleNetwork, null, 2)}\n`);
  writeFileSync(join(outDir, 'viewer-diagnostics.json'), `${JSON.stringify(diagnostics, null, 2)}\n`);

  const gate = evaluateGates({
    consoleNetwork,
    diagnostics,
    scrollHeight: snapshot.scrollHeight,
    captured,
    expected: expectedScreenshots(showcaseIds, options.showcaseOnly),
    scenarioFailures,
    requestedCharacter,
  });
  process.stdout.write(`${JSON.stringify({
    ok: gate.ok,
    failures: gate.failures,
    scrollHeight: snapshot.scrollHeight,
    captured,
  }, null, 2)}\n`);
  return qaViewerExitCode(gate);
}

export async function runQaViewer(argv: readonly string[]): Promise<number> {
  let options: QaViewerOptions;
  try {
    options = parseQaViewerArgs(argv);
  } catch (error) {
    if (error instanceof UsageError) {
      process.stderr.write(`qa-viewer: ${error.message}\n`);
      return 2;
    }
    throw error;
  }
  if (options.chrome !== null && !existsSync(options.chrome)) {
    process.stderr.write(`qa-viewer: chrome binary not found: ${options.chrome}\n`);
    return 2;
  }
  mkdirSync(options.out, { recursive: true });
  const previousChrome = process.env.PXS_CHROME_PATH;
  if (options.chrome !== null) process.env.PXS_CHROME_PATH = options.chrome;
  let exitCode = 1;
  try {
    await withMeasurementSession({
      distDir: options.dist,
      createServer: (serverOptions) => createViewerServer({ ...serverOptions, port: options.port }),
    }, async ({ server, cdp }) => {
      exitCode = await runScenarios(cdp, server.url, options);
    });
  } catch (error) {
    process.stderr.write(`qa-viewer: ${error instanceof Error ? error.message : String(error)}\n`);
    exitCode = 1;
  } finally {
    if (options.chrome !== null) {
      if (previousChrome === undefined) delete process.env.PXS_CHROME_PATH;
      else process.env.PXS_CHROME_PATH = previousChrome;
    }
  }
  return exitCode;
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : '';
if (invokedPath !== '' && import.meta.url === pathToFileURL(invokedPath).href) {
  process.exitCode = await runQaViewer(process.argv.slice(2));
}
