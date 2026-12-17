#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { get } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createViewerServer } from '../src/index.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const USAGE = 'Usage: measure-drop.mjs --input <character.json> [--repeat 3] [--dist packages/viewer/dist] [--out report.json]';
const REQUIRED_VIEWPORT = { width: 1280, height: 720, deviceScaleFactor: 1 };
const LIMIT_MS = 500;

function fail(message) {
  throw new Error(message);
}

function parseArgs(argv) {
  const args = { repeat: 3, dist: null, out: null, input: null };
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    const value = argv[index + 1];
    if (!['--input', '--repeat', '--dist', '--out'].includes(flag)) fail(`unknown argument: ${flag}\n${USAGE}`);
    if (value === undefined || value.startsWith('--')) fail(`missing value for ${flag}\n${USAGE}`);
    index += 1;
    if (flag === '--input') args.input = resolve(process.cwd(), value);
    else if (flag === '--dist') args.dist = resolve(process.cwd(), value);
    else if (flag === '--out') args.out = resolve(process.cwd(), value);
    else {
      const repeat = Number(value);
      if (!Number.isInteger(repeat) || repeat < 1) fail('--repeat must be a positive integer');
      args.repeat = repeat;
    }
  }
  if (!args.input) fail(`missing required --input\n${USAGE}`);
  return args;
}

function browserCandidates() {
  return [
    process.env.PXS_CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
}

function launchBrowser() {
  const executable = browserCandidates().find((candidate) => existsSync(candidate));
  if (!executable) fail('no local Chrome/Edge/Chromium binary found; set PXS_CHROME_PATH');
  const profileDir = mkdtempSync(join(tmpdir(), 'pxs-measure-browser-'));
  const child = spawn(executable, [
    '--headless=new',
    '--remote-debugging-port=0',
    '--remote-allow-origins=*',
    `--user-data-dir=${profileDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-sync',
    '--disable-extensions',
    '--hide-scrollbars',
    '--window-size=1280,720',
    '--force-device-scale-factor=1',
    '--force-color-profile=srgb',
    'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '';
  const endpoint = new Promise((resolveEndpoint, rejectEndpoint) => {
    const timer = setTimeout(() => rejectEndpoint(new Error(`browser did not expose DevTools: ${stderr}`)), 15_000);
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
      const match = /DevTools listening on (ws:\/\/[^\s]+)/.exec(stderr);
      if (match) {
        clearTimeout(timer);
        resolveEndpoint(match[1]);
      }
    });
    child.once('error', (error) => {
      clearTimeout(timer);
      rejectEndpoint(error);
    });
    child.once('exit', (code) => {
      clearTimeout(timer);
      rejectEndpoint(new Error(`browser exited early (${code}): ${stderr}`));
    });
  });
  return { child, profileDir, endpoint, executable };
}

function httpJson(url) {
  return new Promise((resolveJson, rejectJson) => {
    get(url, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { body += chunk; });
      response.on('end', () => {
        try {
          resolveJson(JSON.parse(body));
        } catch (error) {
          rejectJson(error);
        }
      });
    }).on('error', rejectJson);
  });
}

async function pageTarget(wsUrl) {
  const port = new URL(wsUrl).port;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const targets = await httpJson(`http://127.0.0.1:${port}/json/list`);
    const page = targets.find((target) => target.type === 'page' && target.webSocketDebuggerUrl);
    if (page) return page;
    await new Promise((resolveWait) => setTimeout(resolveWait, 100));
  }
  fail('browser page target did not appear');
}

async function connectCdp(wsUrl) {
  const socket = new WebSocket(wsUrl);
  const pending = new Map();
  const events = new Map();
  let nextId = 1;
  await new Promise((resolveOpen, rejectOpen) => {
    socket.addEventListener('open', resolveOpen, { once: true });
    socket.addEventListener('error', () => rejectOpen(new Error('CDP WebSocket failed')), { once: true });
  });
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(typeof event.data === 'string' ? event.data : Buffer.from(event.data).toString('utf8'));
    if (message.id !== undefined) {
      const entry = pending.get(message.id);
      if (!entry) return;
      pending.delete(message.id);
      if (message.error) entry.reject(new Error(`${message.error.message} (${message.error.code})`));
      else entry.resolve(message.result);
      return;
    }
    const listeners = events.get(message.method);
    if (listeners) for (const listener of [...listeners]) listener(message.params);
  });
  function send(method, params = {}) {
    const id = nextId;
    nextId += 1;
    return new Promise((resolveSend, rejectSend) => {
      pending.set(id, { resolve: resolveSend, reject: rejectSend });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }
  function on(method, listener) {
    const list = events.get(method) ?? [];
    list.push(listener);
    events.set(method, list);
    return () => {
      const current = events.get(method);
      if (!current) return;
      const index = current.indexOf(listener);
      if (index !== -1) current.splice(index, 1);
    };
  }
  function once(method, timeoutMs = 20_000) {
    return new Promise((resolveEvent, rejectEvent) => {
      let off = () => {};
      const timer = setTimeout(() => {
        off();
        rejectEvent(new Error(`timed out waiting for ${method}`));
      }, timeoutMs);
      off = on(method, (params) => {
        clearTimeout(timer);
        off();
        resolveEvent(params);
      });
    });
  }
  return { send, once, on, close: () => socket.close() };
}

function validateSample(sample) {
  const fields = ['loadMs', 'validateMs', 'compileMs', 'firstDrawMs', 'deckEnableMs', 'totalMs'];
  for (const field of fields) {
    if (typeof sample[field] !== 'number' || !Number.isFinite(sample[field]) || sample[field] < 0) {
      fail(`sample ${field} is invalid: ${String(sample[field])}`);
    }
  }
  const phaseSum = sample.loadMs + sample.validateMs + sample.compileMs + sample.firstDrawMs + sample.deckEnableMs;
  if (Math.abs(phaseSum - sample.totalMs) > 1e-6) {
    fail(`sample phases sum ${phaseSum} != totalMs ${sample.totalMs}`);
  }
  if (!/^[0-9a-f]{64}$/.test(sample.bundleSha256)) fail(`invalid bundleSha256: ${sample.bundleSha256}`);
  if (typeof sample.archetype !== 'string' || sample.archetype.length === 0) fail('sample archetype missing');
  if (!(sample.totalMs < LIMIT_MS)) fail(`sample totalMs ${sample.totalMs} is not < ${LIMIT_MS}ms`);
}

export async function withMeasurementSession({
  distDir,
  createServer = createViewerServer,
  launchBrowser: launch = launchBrowser,
  findPage = pageTarget,
  connect = connectCdp,
}, run) {
  const server = await createServer({ port: 0, distDir });
  let browser;
  let cdp;
  try {
    browser = launch();
    const wsUrl = await browser.endpoint;
    const target = await findPage(wsUrl);
    cdp = await connect(target.webSocketDebuggerUrl);
    return await run({ server, cdp });
  } finally {
    cdp?.close();
    if (browser && browser.child.exitCode === null && browser.child.signalCode === null) {
      await new Promise((resolveExit) => {
        const timer = setTimeout(() => {
          if (browser.child.exitCode === null && browser.child.signalCode === null) browser.child.kill('SIGKILL');
          resolveExit();
        }, 2000);
        browser.child.once('exit', () => {
          clearTimeout(timer);
          resolveExit();
        });
        browser.child.kill('SIGTERM');
      });
    }
    await server.close();
    if (browser) rmSync(browser.profileDir, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!existsSync(args.input)) fail(`input file not found: ${args.input}`);
  const distDir = args.dist ?? join(REPO_ROOT, 'packages', 'viewer', 'dist');
  if (!existsSync(join(distDir, 'index.html')) || !existsSync(join(distDir, 'vendor/runtime/src/index.js'))) {
    fail(`static viewer distribution missing at ${distDir}; run "npm run build" first`);
  }
  await withMeasurementSession({ distDir }, async ({ server, cdp }) => {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: REQUIRED_VIEWPORT.width,
      height: REQUIRED_VIEWPORT.height,
      deviceScaleFactor: REQUIRED_VIEWPORT.deviceScaleFactor,
      mobile: false,
    });
    const loaded = cdp.once('Page.loadEventFired');
    await cdp.send('Page.navigate', { url: server.url });
    await loaded;

    const documentNode = await cdp.send('DOM.getDocument', { depth: 1 });
    const inputNode = await cdp.send('DOM.querySelector', { nodeId: documentNode.root.nodeId, selector: '#file-input' });
    if (!inputNode.nodeId) fail('viewer page is missing #file-input');
    await cdp.send('DOM.setFileInputFiles', { nodeId: inputNode.nodeId, files: [args.input] });

    const expression = `(async () => {
      const moduleUrl = new URL('./assets/measure.js', location.href).href;
      const { measureDrop } = await import(moduleUrl);
      const input = document.getElementById('file-input');
      if (!input.files || !input.files[0]) throw new Error('file input is empty');
      const file = input.files[0];
      const warmup = await measureDrop(file);
      const samples = [];
      for (let index = 0; index < ${args.repeat}; index += 1) samples.push(await measureDrop(file));
      return {
        warmup,
        samples,
        viewport: {
          width: window.innerWidth,
          height: window.innerHeight,
          deviceScaleFactor: window.devicePixelRatio,
        },
      };
    })()`;
    const evaluated = await cdp.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (evaluated.exceptionDetails) {
      const details = evaluated.exceptionDetails;
      fail(`page measurement failed: ${details.exception?.description ?? details.text}`);
    }
    const value = evaluated.result.value;
    if (
      value.viewport.width !== REQUIRED_VIEWPORT.width
      || value.viewport.height !== REQUIRED_VIEWPORT.height
      || value.viewport.deviceScaleFactor !== REQUIRED_VIEWPORT.deviceScaleFactor
    ) {
      fail(`unexpected viewport ${JSON.stringify(value.viewport)}; expected 1280x720 DPR1`);
    }
    validateSample(value.warmup);
    for (const sample of value.samples) validateSample(sample);
    let product = `HeadlessChrome/${value.viewport.width}`;
    try {
      const version = await cdp.send('Browser.getVersion');
      if (version.product) product = version.product;
    } catch {
      // Browser.getVersion is unavailable on some page sessions; keep UA fallback.
    }
    const report = {
      browser: product,
      viewport: REQUIRED_VIEWPORT,
      input: args.input,
      repeat: args.repeat,
      warmupDiscarded: true,
      samples: value.samples,
    };
    const json = `${JSON.stringify(report, null, 2)}\n`;
    if (args.out) writeFileSync(args.out, json);
    process.stdout.write(json);
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await main();
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}
