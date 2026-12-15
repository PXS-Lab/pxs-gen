import { resolveClipId } from 'pxs-gen/protocol';
import { LiveCharacterBank, compilePixelCharacter, projectPoint, socketPosition } from 'pxs-gen/pixel';
import { CharacterController, drawFrame } from 'pxs-gen/render-canvas2d';
import { Runtime } from 'pxs-gen/runtime';

import { createSandboxDriver, layoutTree } from './sandbox.js';
import { createRevisionStore } from './store.js';

const TOKEN_KEY = 'pxs-gen.viewer.token';
const FIXED_DT_MS = 16;
const STAGE_SCALE = 4;
const byId = (id) => document.getElementById(id);
const canvas = byId('stage');
const context = canvas.getContext('2d');
const playButton = byId('play');
const stepButton = byId('step');
const speedSelect = byId('speed');
const facingSelect = byId('facing');
const hideEquipmentInput = byId('hide-equipment');
const overlaysInput = byId('overlays');
const stageStatus = byId('stage-status');
const inspectRows = byId('inspect-rows');
const tryOnControls = byId('try-on');
const specBundle = byId('spec-bundle');
const specTree = byId('spec-tree');
const specSample = byId('spec-sample');
const specDiagnostics = byId('spec-diagnostics');
const btTree = byId('bt-tree');
const btTrace = byId('bt-trace');
const btRunner = byId('bt-runner');
const persistentRows = byId('blackboard-persistent');
const episodeRows = byId('blackboard-episode');
const sensorFields = byId('sensor-fields');
const pulseTicks = byId('pulse-ticks');
const pulseHit = byId('pulse-hit');
const pulseClick = byId('pulse-click');
const sandboxStatus = byId('sandbox-status');
const errorBox = byId('error');
const revisionOutput = byId('revision');
const controlIds = ['play', 'step', 'speed', 'facing', 'hide-equipment', 'overlays'];
for (const id of controlIds) byId(id).disabled = true;

const token = sessionStorage.getItem(TOKEN_KEY);
const lifetime = new AbortController();
let sourceBundle = null;
let sourceTree = null;
let effectiveBundle = null;
let stateProjection = null;
let diagnostics = [];
let admittedFacings = [];
let currentFacing = null;
let firstActionId = null;
let runtime = null;
let driver = null;
let bank = null;
let controller = null;
let treeRows = [];
let tryOn = {};
let playing = false;
let speed = 1;
let hideEquipment = false;
let showOverlays = false;
let pendingSteps = 0;
let treePendingMs = 0;
let simulationTick = 0;
let lastSpecTick = -1;
let loadedRevision = 0;
let reloadQueue = Promise.resolve();

function showError(error) {
  if (lifetime.signal.aborted) return;
  errorBox.hidden = false;
  errorBox.textContent = error instanceof Error ? error.message : String(error);
}

async function api(path) {
  if (!token) throw new Error('Open the tokenized preview URL printed by pxs-gen preview.');
  const response = await fetch(path, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
    signal: lifetime.signal,
  });
  if (!response.ok) throw new Error(`${path} failed with HTTP ${response.status}.`);
  return response.json();
}

function setControlsEnabled(enabled) {
  for (const id of controlIds) byId(id).disabled = !enabled;
}

function setPlaying(value) {
  playing = value;
  playButton.textContent = playing ? 'Pause' : 'Play';
  playButton.setAttribute('aria-pressed', String(playing));
  if (!controller) return;
  if (playing) controller.start();
  else controller.stop();
}

function stepOnce() {
  if (!controller) return;
  setPlaying(false);
  pendingSteps = 1;
  controller.frame(0);
}

const stageRuntime = {
  advance(deltaMs) {
    if (driver) {
      let steps = pendingSteps;
      pendingSteps = 0;
      if (steps === 0) {
        treePendingMs += deltaMs * speed;
        steps = Math.min(8, Math.floor(treePendingMs / FIXED_DT_MS));
        treePendingMs -= steps * FIXED_DT_MS;
      }
      let output = null;
      for (let index = 0; index < steps; index += 1) {
        simulationTick += 1;
        output = driver.tick();
      }
      if (output) renderSandbox(output);
      return;
    }
    const manualSteps = pendingSteps;
    pendingSteps = 0;
    if (manualSteps > 0) {
      for (let index = 0; index < manualSteps; index += 1) runtime.advance(FIXED_DT_MS);
      simulationTick += manualSteps;
      return;
    }
    simulationTick += runtime.advance(deltaMs * speed).ticks;
  },
  sample() {
    return runtime.sample();
  },
  get facing() {
    return runtime.facing;
  },
};

function updateSample(sample) {
  stageStatus.textContent = `${playing ? 'Playing' : 'Paused'} at tick ${simulationTick}`;
  if (simulationTick === lastSpecTick) return;
  lastSpecTick = simulationTick;
  specSample.textContent = JSON.stringify(sample, null, 2);
}

function onFrame(sample, frame) {
  if (!context) return;
  const facing = runtime.facing ?? currentFacing;
  let displayFrame = frame;
  if (!displayFrame && !sample && firstActionId && bank) {
    displayFrame = bank.getFrame(firstActionId, 0, { facing, hideEquipment });
  }
  if (!displayFrame) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    updateSample(sample);
    return;
  }
  if (canvas.width !== displayFrame.width) canvas.width = displayFrame.width;
  if (canvas.height !== displayFrame.height) canvas.height = displayFrame.height;
  context.imageSmoothingEnabled = false;
  canvas.style.width = `${displayFrame.width * STAGE_SCALE}px`;
  canvas.style.height = `${displayFrame.height * STAGE_SCALE}px`;
  drawFrame(context, displayFrame);
  if (showOverlays) drawOverlays(displayFrame, facing);
  updateSample(sample);
}

function drawOverlays(frame, facing) {
  const projection = stateProjection ?? sourceBundle.rig.extensions?.['pxs.rig2d']?.defaultProjection;
  if (!projection) return;
  const rig = sourceBundle.rig;
  const motionScale = rig.motionScale ?? 1;
  const mirrored = rig.extensions?.['pxs.rig2d']?.facingMirrors?.[facing] === true;
  const mirrorX = (value) => mirrored ? projection.cellWidth - 1 - value : value;
  const socketPoint = (socketId) => projectPoint(
    projection,
    socketPosition(rig, socketId),
    frame.state.sockets[socketId]?.translate,
    motionScale,
  );
  const cross = (point, color) => {
    const x = Math.round(mirrorX(point.px));
    const y = Math.round(point.py);
    context.strokeStyle = color;
    context.beginPath();
    context.moveTo(x - 1.5, y + 0.5);
    context.lineTo(x + 1.5, y + 0.5);
    context.moveTo(x + 0.5, y - 1.5);
    context.lineTo(x + 0.5, y + 1.5);
    context.stroke();
  };

  context.save();
  context.lineWidth = 1;
  context.strokeStyle = '#ff00ff';
  context.beginPath();
  context.moveTo(0, Math.floor(projection.groundY) + 0.5);
  context.lineTo(canvas.width, Math.floor(projection.groundY) + 0.5);
  context.stroke();
  context.strokeStyle = '#00ffff';
  const centerX = Math.round(mirrorX(Math.floor(projection.cellWidth / 2)));
  context.beginPath();
  context.moveTo(centerX + 0.5, 0);
  context.lineTo(centerX + 0.5, canvas.height);
  context.stroke();

  for (const socketId of Object.keys(rig.sockets).sort()) cross(socketPoint(socketId), '#ffff00');
  if (!hideEquipment) {
    for (const [slot, partId] of Object.entries(effectiveBundle.equipment).sort()) {
      const slotDef = rig.slots[slot];
      const part = effectiveBundle.parts[partId];
      if (!slotDef || !part?.representations?.['pxs-2d']) continue;
      cross(socketPoint(slotDef.socket), '#ff0000');
    }
  }

  const action = effectiveBundle.actions[frame.actionId];
  if (!action) {
    context.restore();
    return;
  }
  const clip = effectiveBundle.clips[resolveClipId(effectiveBundle, action, facing)];
  const clipFrames = clip?.facingClips?.[facing] ?? clip?.frames ?? [];
  let elapsedMs = 0;
  for (let index = 0; index < frame.state.frameIndex; index += 1) elapsedMs += clipFrames[index]?.durationMs ?? 0;
  for (const volume of action.volumes ?? []) {
    if (elapsedMs < volume.startMs || elapsedMs >= volume.endMs) continue;
    const center = projectPoint(
      projection,
      volume.shape.center,
      volume.socket ? frame.state.sockets[volume.socket]?.translate : undefined,
      motionScale,
    );
    const halfX = volume.shape.type === 'box'
      ? volume.shape.size[0] * projection.pixelsPerUnit / 2
      : volume.shape.radius * projection.pixelsPerUnit;
    const halfY = volume.shape.type === 'box'
      ? volume.shape.size[1] * projection.pixelsPerUnit / 2
      : volume.shape.radius * projection.pixelsPerUnit;
    let x0 = center.px - halfX;
    let x1 = center.px + halfX;
    if (mirrored) [x0, x1] = [projection.cellWidth - x1, projection.cellWidth - x0];
    const y0 = center.py - halfY;
    const y1 = center.py + halfY;
    context.strokeStyle = volume.kind === 'hitbox' ? '#ff0000' : volume.kind === 'hurtbox' ? '#0080ff' : '#ff00ff';
    context.strokeRect(Math.round(x0) + 0.5, Math.round(y0) + 0.5, Math.max(1, Math.round(x1 - x0)), Math.max(1, Math.round(y1 - y0)));
  }
  context.restore();
}

function renderInspect() {
  inspectRows.replaceChildren();
  if (!effectiveBundle) return;
  const compiled = compilePixelCharacter(effectiveBundle, { facing: currentFacing, hideEquipment });
  for (const actionId of Object.keys(effectiveBundle.actions).sort()) {
    const frames = compiled.frames[actionId] ?? [];
    const frameWidth = Math.max(1, ...frames.map((frame) => frame.width));
    const frameHeight = Math.max(1, ...frames.map((frame) => frame.height));
    const row = document.createElement('div');
    row.className = 'inspect-row';
    const label = document.createElement('div');
    label.className = 'inspect-label';
    const name = document.createElement('span');
    name.textContent = actionId;
    const meta = document.createElement('span');
    meta.textContent = `${frames.length} frames, ${frames.reduce((total, frame) => total + frame.durationMs, 0)} ms`;
    label.append(name, meta);
    const scroll = document.createElement('div');
    scroll.className = 'inspect-scroll';
    const sheet = document.createElement('canvas');
    sheet.width = frameWidth * frames.length;
    sheet.height = frameHeight;
    const sheetContext = sheet.getContext('2d');
    if (sheetContext) {
      sheetContext.imageSmoothingEnabled = false;
      frames.forEach((frame, index) => drawFrame(sheetContext, frame, {
        x: index * frameWidth + Math.floor((frameWidth - frame.width) / 2),
        y: Math.floor((frameHeight - frame.height) / 2),
      }));
    }
    scroll.append(sheet);
    row.append(label, scroll);
    inspectRows.append(row);
  }
}

function bundleWithTryOn() {
  const bundle = structuredClone(sourceBundle);
  for (const [slot, partId] of Object.entries(tryOn)) {
    if (bundle.parts[partId]?.slot === slot) bundle.equipment[slot] = partId;
  }
  return bundle;
}

function applyTryOn() {
  effectiveBundle = bundleWithTryOn();
  bank.setBundle(effectiveBundle);
  renderInspect();
  controller.setVariant({ facing: currentFacing, hideEquipment });
  if (!playing) controller.frame(0);
}

function renderTryOn() {
  tryOnControls.replaceChildren();
  for (const slot of Object.keys(sourceBundle.rig.slots).sort()) {
    const label = document.createElement('label');
    label.textContent = slot;
    const select = document.createElement('select');
    const parts = Object.values(sourceBundle.parts)
      .filter((part) => part.slot === slot && part.representations?.['pxs-2d'])
      .sort((left, right) => left.id.localeCompare(right.id));
    for (const part of parts) {
      const option = document.createElement('option');
      option.value = part.id;
      option.textContent = part.name ? `${part.id} — ${part.name}` : part.id;
      select.append(option);
    }
    select.value = effectiveBundle.equipment[slot] ?? '';
    select.disabled = parts.length === 0;
    select.addEventListener('change', () => {
      tryOn[slot] = select.value;
      try {
        applyTryOn();
      } catch (error) {
        showError(error);
      }
    });
    label.append(select);
    tryOnControls.append(label);
  }
}

function renderFacingOptions() {
  facingSelect.replaceChildren();
  for (const facing of admittedFacings) {
    const option = document.createElement('option');
    option.value = facing;
    option.textContent = facing;
    facingSelect.append(option);
  }
  facingSelect.value = currentFacing;
}

function renderSpec() {
  specBundle.textContent = JSON.stringify(sourceBundle, null, 2);
  specTree.textContent = JSON.stringify(sourceTree, null, 2) ?? 'null';
  specDiagnostics.textContent = JSON.stringify(diagnostics, null, 2);
}

function renderTree() {
  btTree.replaceChildren();
  treeRows = [];
  if (!sourceTree) return;
  for (const node of layoutTree(sourceTree)) {
    const item = document.createElement('li');
    item.dataset.nodeId = node.id;
    item.style.paddingLeft = `${0.45 + node.depth * 0.9}rem`;
    item.textContent = `${node.id} (${node.type})`;
    btTree.append(item);
    treeRows.push(item);
  }
}

function sensorKeys(node, keys = new Set()) {
  if (node.type === 'check' && (node.params?.from === undefined || node.params.from === 'sensor') && typeof node.params?.key === 'string') {
    keys.add(node.params.key);
  }
  for (const child of node.children ?? []) sensorKeys(child, keys);
  if (node.child) sensorKeys(node.child, keys);
  return keys;
}

function renderSensors() {
  sensorFields.replaceChildren();
  const keys = sourceTree ? [...sensorKeys(sourceTree.root)].sort() : [];
  for (const key of new Set([...keys, 'hit', 'click'])) {
    const label = document.createElement('label');
    label.textContent = key;
    const input = document.createElement('input');
    input.type = 'number';
    input.step = 'any';
    input.value = '0';
    input.disabled = !driver;
    input.addEventListener('input', () => driver?.setSensor(key, Number(input.value)));
    label.append(input);
    sensorFields.append(label);
  }
  pulseTicks.disabled = !driver;
  pulseHit.disabled = !driver;
  pulseClick.disabled = !driver;
}

function renderBlackboard(tbody, values) {
  tbody.replaceChildren();
  const entries = Object.entries(values).sort(([left], [right]) => left.localeCompare(right));
  if (entries.length === 0) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 2;
    cell.textContent = 'empty';
    row.append(cell);
    tbody.append(row);
    return;
  }
  for (const [key, value] of entries) {
    const row = document.createElement('tr');
    const keyCell = document.createElement('td');
    keyCell.textContent = key;
    const valueCell = document.createElement('td');
    valueCell.textContent = JSON.stringify(value);
    row.append(keyCell, valueCell);
    tbody.append(row);
  }
}

function renderSandbox(output) {
  const active = new Set(output?.activeNodeIds ?? []);
  for (const row of treeRows) row.classList.toggle('active', active.has(row.dataset.nodeId));
  renderBlackboard(persistentRows, output?.blackboard.persistent ?? {});
  renderBlackboard(episodeRows, output?.blackboard.episode ?? {});
  btTrace.replaceChildren();
  btRunner.textContent = 'Not ticked yet.';
  if (!sourceTree) {
    sandboxStatus.textContent = 'No behavior tree loaded.';
    return;
  }
  if (!output) return;
  sandboxStatus.textContent = `${sourceTree.id}: ${output.status} at tick ${output.runner.tick}`;
  btRunner.textContent = JSON.stringify(output.runner, null, 2);
  for (const record of output.lastTrace) {
    const row = document.createElement('tr');
    const values = [
      record.seq,
      record.tick,
      record.kind,
      record.nodeId ?? record.intentId ?? record.event ?? '',
      record.status ?? record.reason ?? record.type ?? '',
    ];
    for (const value of values) {
      const cell = document.createElement('td');
      cell.textContent = String(value);
      row.append(cell);
    }
    btTrace.append(row);
  }
}

async function loadState() {
  const next = await api('/api/state');
  controller?.stop();
  sourceBundle = next.bundle;
  sourceTree = next.tree;
  stateProjection = next.projection;
  diagnostics = next.diagnostics;
  admittedFacings = next.admittedFacings;
  const canonicalFacing = sourceBundle.rig.facing.canonicalDirection;
  if (!admittedFacings.includes(currentFacing)) {
    currentFacing = admittedFacings.includes(canonicalFacing) ? canonicalFacing : admittedFacings[0] ?? canonicalFacing;
  }
  for (const [slot, partId] of Object.entries(tryOn)) {
    if (sourceBundle.parts[partId]?.slot !== slot) delete tryOn[slot];
  }
  effectiveBundle = bundleWithTryOn();
  firstActionId = Object.keys(sourceBundle.actions).sort()[0] ?? null;
  runtime = new Runtime({
    bundle: sourceBundle,
    seed: 0,
    fixedDtMs: FIXED_DT_MS,
    defaultActionId: sourceTree ? undefined : firstActionId ?? undefined,
  });
  driver = sourceTree ? createSandboxDriver({ runtime, tree: sourceTree, seed: 0, fixedDtMs: FIXED_DT_MS }) : null;
  bank ??= new LiveCharacterBank(sourceBundle, { maxEntries: 8 });
  bank.setBundle(effectiveBundle);
  treePendingMs = 0;
  pendingSteps = 0;
  simulationTick = 0;
  lastSpecTick = -1;
  renderFacingOptions();
  renderTryOn();
  renderInspect();
  renderSpec();
  renderTree();
  renderSensors();
  renderSandbox(null);
  if (!controller) controller = new CharacterController({ runtime: stageRuntime, bank, onFrame });
  controller.setVariant({ facing: currentFacing, hideEquipment });
  runtime.request({ kind: 'facing', direction: currentFacing });
  controller.frame(0);
  loadedRevision = next.revision;
  revisionOutput.textContent = String(next.revision);
  setControlsEnabled(true);
  if (playing) controller.start();
  return next;
}

function pushOf(state) {
  return {
    revision: state.revision,
    workspaceRevision: state.workspaceRevision,
    changedIds: [],
    diagnostics: state.diagnostics,
  };
}

const store = createRevisionStore((push) => {
  if (push.revision <= loadedRevision) return;
  reloadQueue = reloadQueue.then(async () => {
    if (loadedRevision >= push.revision) return;
    const next = await loadState();
    store.apply(pushOf(next));
  });
});

async function poll() {
  while (!lifetime.signal.aborted) {
    const push = await api(`/api/events?sinceRevision=${store.revision}`);
    store.apply(push);
    await reloadQueue;
  }
}

playButton.addEventListener('click', () => setPlaying(!playing));
stepButton.addEventListener('click', stepOnce);
speedSelect.addEventListener('change', () => { speed = Number(speedSelect.value); });
facingSelect.addEventListener('change', () => {
  currentFacing = facingSelect.value;
  if (!runtime) return;
  runtime.request({ kind: 'facing', direction: currentFacing });
  controller.setVariant({ facing: currentFacing, hideEquipment });
  renderInspect();
  if (!playing) stepOnce();
});
hideEquipmentInput.addEventListener('change', () => {
  hideEquipment = hideEquipmentInput.checked;
  if (!controller) return;
  controller.setVariant({ facing: currentFacing, hideEquipment });
  renderInspect();
  if (!playing) controller.frame(0);
});
overlaysInput.addEventListener('change', () => {
  showOverlays = overlaysInput.checked;
  if (!playing) controller?.frame(0);
});

function pulseSensor(key) {
  const ticks = Number(pulseTicks.value);
  if (!Number.isInteger(ticks) || ticks < 1) {
    showError(new Error('Pulse ticks must be a positive integer.'));
    return;
  }
  driver?.pulse(key, ticks);
}
pulseHit.addEventListener('click', () => pulseSensor('hit'));
pulseClick.addEventListener('click', () => pulseSensor('click'));
window.addEventListener('pagehide', () => {
  controller?.stop();
  lifetime.abort();
});

async function start() {
  const initial = await loadState();
  store.apply(pushOf(initial));
  await reloadQueue;
  void poll().catch((error: unknown) => showError(error));
}

start().catch((error: unknown) => showError(error));
