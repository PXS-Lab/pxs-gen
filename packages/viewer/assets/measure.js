import { mountViewerApp } from './app.js';
import { loadViewerFile } from './loaders.js';

const STAGE_ID = 'pxs-measure-stage';

let stageApp = null;
let phaseRecorder = null;

function ensureStage() {
  if (stageApp) return stageApp;
  let root = document.getElementById(STAGE_ID);
  if (!root) {
    root = document.createElement('div');
    root.id = STAGE_ID;
    root.className = 'workbench';
    document.body.appendChild(root);
  }
  stageApp = mountViewerApp(root, null, {
    onPhase(phase) {
      phaseRecorder?.(phase, performance.now());
    },
  });
  return stageApp;
}

function trackedFile(file, onReadEnd) {
  return {
    name: file.name,
    size: file.size,
    type: file.type,
    lastModified: file.lastModified,
    webkitRelativePath: file.webkitRelativePath,
    async arrayBuffer() {
      const buffer = await file.arrayBuffer();
      onReadEnd();
      return buffer;
    },
    async text() {
      const text = await file.text();
      onReadEnd();
      return text;
    },
  };
}

async function bundleSha256(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  let hex = '';
  for (const byte of new Uint8Array(digest)) hex += byte.toString(16).padStart(2, '0');
  return hex;
}

export async function measureDrop(file) {
  if (!file || typeof file.name !== 'string') {
    throw new TypeError('measureDrop requires a File');
  }
  const app = ensureStage();
  const marks = {};
  let readEnd = 0;
  phaseRecorder = (phase, time) => {
    marks[phase] = time;
  };
  let input;
  let totalMs;
  try {
    const start = performance.now();
    input = await loadViewerFile(trackedFile(file, () => {
      readEnd = performance.now();
    }));
    const loaded = performance.now();
    app.load(input);
    const enabled = marks.enabled ?? performance.now();
    const compiled = marks.compiled ?? loaded;
    const drawn = marks.drawn ?? compiled;
    const loadMs = readEnd - start;
    const validateMs = loaded - readEnd;
    const compileMs = compiled - loaded;
    const firstDrawMs = drawn - compiled;
    const deckEnableMs = enabled - drawn;
    totalMs = enabled - start;
    const bytes = new Uint8Array(await file.arrayBuffer());
    return {
      archetype: input.bundle.id,
      bundleSha256: await bundleSha256(bytes),
      loadMs,
      validateMs,
      compileMs,
      firstDrawMs,
      deckEnableMs,
      totalMs,
    };
  } finally {
    phaseRecorder = null;
  }
}
