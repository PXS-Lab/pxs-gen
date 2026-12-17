import { canonicalStringify, hashBytes } from '@pxs-gen/protocol';

export const VIEWER_DIAGNOSTICS_SCHEMA = 'pxs-gen/viewer-diagnostics/1';
const DIAGNOSTIC_CODES = [
  'EDGE_OVERFLOW',
  'ANCHOR_DRIFT',
  'LAYER_CLIPPING',
  'DETACHED_LIMB',
  'POSE_MISSING',
  'EMPTY_FRAME',
];
const SOURCES = new Set(['showcase', 'file', 'folder', 'zip']);
const CHARACTER_ERROR = "That file isn't a pxs-gen/2.0 character. Drop a character JSON, folder or ZIP.";
const EXTENSION_ERROR = "That extension couldn't be loaded. The current character is unchanged.";

function orderedActionIds(character) {
  return Object.keys(character?.frames ?? {});
}

function resolveExtensions(bundle, extensions) {
  if (Array.isArray(extensions)) return extensions.map((id) => String(id));
  const list = Array.isArray(bundle?.actionExtensions) ? bundle.actionExtensions : [];
  return list.map((entry) => entry?.id).filter((id) => typeof id === 'string');
}

export function buildViewerDiagnostics({
  character = null,
  bundle = null,
  source = null,
  extensions,
  loadMs = 0,
} = {}) {
  const framesRecord = character?.frames ?? {};
  const diagnostics = character?.diagnostics ?? [];
  const perAction = {};
  let frameCount = 0;
  const brokenActions = [];

  for (const actionId of orderedActionIds(character)) {
    const frames = framesRecord[actionId]?.frames ?? [];
    frameCount += frames.length;
    const hashes = new Set();
    for (const frame of frames) hashes.add(hashBytes(frame.rgba));
    const codes = {};
    for (const code of DIAGNOSTIC_CODES) codes[code] = 0;
    let errors = 0;
    let warnings = 0;
    for (const diagnostic of diagnostics) {
      if (diagnostic.actionId !== actionId) continue;
      codes[diagnostic.code] = (codes[diagnostic.code] ?? 0) + 1;
      if (diagnostic.severity === 'error') errors += 1;
      else warnings += 1;
    }
    if (errors > 0) brokenActions.push(actionId);
    perAction[actionId] = {
      frameCount: frames.length,
      uniqueFrameHashes: hashes.size,
      errors,
      warnings,
      codes,
    };
  }

  let errorCount = 0;
  let warningCount = 0;
  let poseMissingCount = 0;
  let overflowCount = 0;
  for (const diagnostic of diagnostics) {
    if (diagnostic.severity === 'error') errorCount += 1;
    else warningCount += 1;
    if (diagnostic.code === 'POSE_MISSING') poseMissingCount += 1;
    if (diagnostic.code === 'EDGE_OVERFLOW') overflowCount += 1;
  }

  return {
    schema: VIEWER_DIAGNOSTICS_SCHEMA,
    bundleId: bundle?.id ?? null,
    contentHash: character?.contentHash ?? null,
    actionLib: bundle?.actionLib ?? character?.actionLib ?? null,
    source: SOURCES.has(source) ? source : null,
    extensions: resolveExtensions(bundle, extensions),
    actionCount: orderedActionIds(character).length,
    frameCount,
    brokenActions,
    errorCount,
    warningCount,
    poseMissingCount,
    overflowCount,
    loadMs: typeof loadMs === 'number' && Number.isFinite(loadMs) ? loadMs : 0,
    perAction,
  };
}

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

export function publishViewerDiagnostics(doc, report) {
  const frozen = deepFreeze(report);
  const script = doc && typeof doc.getElementById === 'function'
    ? doc.getElementById('pxs-viewer-diagnostics')
    : null;
  if (script) script.textContent = canonicalStringify(frozen);
  const view = doc && doc.defaultView ? doc.defaultView : globalThis;
  if (view) view.__PXS_VIEWER_DIAGNOSTICS__ = frozen;
  return frozen;
}

export function viewerErrorMessage(error, kind) {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  const resolved = kind ?? (/extension/i.test(message) ? 'extension' : 'character');
  return resolved === 'extension' ? EXTENSION_ERROR : CHARACTER_ERROR;
}
