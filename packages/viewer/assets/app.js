import {
  BODY_SLOTS,
  EQUIPMENT_SLOTS,
  V2ValidationError,
  validateV2Bundle,
} from '@pxs-gen/protocol';
import {
  COMPARE_MODES,
  buildWhiteboxCharacter,
  comparisonCanvasSize,
  drawComparison,
} from './compare.js';
import { DECK_SPEEDS, createDeck } from './deck.js';
import {
  buildViewerDiagnostics,
  publishViewerDiagnostics,
  viewerErrorMessage,
} from './diagnostics.js';
import { buildGuideGeometry, buildGuideModel } from './guides.js';
import { loadViewerExtensions, loadViewerFiles, loadViewerZip } from './loaders.js';
import { SHOWCASE_ENTRIES } from './showcase.js';
import { setSlotEnabled } from './slots.js';

const STAGE_SIZE = 64;
const DEFAULT_ZOOM = 4;
const SLOT_ABSENT_TITLE = 'Not present on this character';
const COMPARE_LABELS = { off: 'Off', 'onion-skin': 'Onion-skin', 'side-by-side': 'Side-by-side' };

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function checkboxControl(id, labelText) {
  const label = element('label', 'check');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.id = id;
  label.append(input, document.createTextNode(labelText));
  return { label, input };
}

function selectControl(id, options) {
  const select = document.createElement('select');
  select.id = id;
  for (const [value, label] of options) {
    const option = document.createElement('option');
    option.value = String(value);
    option.textContent = label;
    select.append(option);
  }
  select.value = String(options[0][0]);
  return select;
}

function isSlotPresent(bundle, slot) {
  if (!bundle) return false;
  if (slot === 'vfx') return Boolean(bundle.vfxParts || bundle.vfx);
  if (!bundle.parts || !bundle.parts[slot]) return false;
  if (EQUIPMENT_SLOTS.includes(slot)) {
    return Boolean(bundle.equipment && bundle.equipment[slot] !== undefined);
  }
  return true;
}

export function mountViewerApp(root, input, options = {}) {
  if (!root) throw new Error('A mount root is required');
  const clock = typeof options.now === 'function'
    ? options.now
    : (typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? () => performance.now()
      : null);
  const ownerDoc = options.doc ?? globalThis.document;

  const panel = element('section', 'panel deck-panel');
  panel.setAttribute('aria-labelledby', 'deck-title');
  const heading = element('div', 'panel-heading');
  const title = element('h2', undefined, 'Action Deck');
  title.id = 'deck-title';
  heading.append(title, element('p', undefined, 'Zoom, compare and play the built-in actions.'));

  const playButton = element('button', undefined, 'Play');
  playButton.type = 'button';
  playButton.id = 'deck-play';
  playButton.setAttribute('aria-pressed', 'false');
  const stepButton = element('button', undefined, 'Step');
  stepButton.type = 'button';
  stepButton.id = 'deck-step';
  const restartButton = element('button', undefined, 'Restart');
  restartButton.type = 'button';
  restartButton.id = 'deck-restart';

  const speedSelect = selectControl(
    'deck-speed',
    DECK_SPEEDS.map((speed) => [speed, `${speed}x`]),
  );
  speedSelect.value = '1';
  const speedLabel = element('label', undefined, 'Speed');
  speedLabel.append(speedSelect);

  const zoomSelect = selectControl('zoom-select', [[4, '4x'], [6, '6x'], [8, '8x']]);
  const zoomLabel = element('label', undefined, 'Zoom');
  zoomLabel.append(zoomSelect);

  const facingSelect = selectControl('facing-select', [['e', 'Right'], ['w', 'Left']]);
  const facingLabel = element('label', undefined, 'Facing');
  facingLabel.append(facingSelect);

  const compareSelect = selectControl('compare-select', [
    ['off', COMPARE_LABELS.off],
    ...COMPARE_MODES.map((mode) => [mode, COMPARE_LABELS[mode]]),
  ]);
  const compareLabel = element('label', undefined, 'Whitebox compare');
  compareLabel.append(compareSelect);

  const deckControls = element('div', 'controls deck-controls');
  deckControls.append(playButton, stepButton, restartButton, speedLabel);
  const viewControls = element('div', 'controls view-controls');
  viewControls.append(zoomLabel, facingLabel, compareLabel);

  const gridControl = checkboxControl('guide-grid', 'Grid');
  const groundControl = checkboxControl('guide-ground', 'Ground');
  const bodyControl = checkboxControl('guide-body', 'Body');
  const guideControls = element('div', 'guide-controls');
  guideControls.append(gridControl.label, groundControl.label, bodyControl.label);

  const guideGeometry = buildGuideGeometry(buildGuideModel());
  const stageWrap = element('div', 'stage-surface deck-stage-wrap');
  const stageFrame = element('div', 'stage-frame');
  const canvas = document.createElement('canvas');
  canvas.className = 'deck-stage';
  const context = canvas.getContext('2d');
  const stageCanvas = document.createElement('canvas');
  const stageContext = stageCanvas.getContext('2d');

  const overlay = element('div', 'stage-overlay');
  overlay.setAttribute('aria-hidden', 'true');
  const gridLayer = element('div', 'guide-grid-lines');
  const gridLines = [];
  const addGridLine = (axis, line) => {
    const node = element('span', `guide-line ${axis}${line.strong ? ' strong' : ''}`);
    gridLayer.append(node);
    gridLines.push({ node, axis, position: line.position });
  };
  for (const line of guideGeometry.grid.vertical) addGridLine('vertical', line);
  for (const line of guideGeometry.grid.horizontal) addGridLine('horizontal', line);
  const groundLine = element('span', 'guide-line horizontal guide-ground-line');
  const bodyGuideLayer = element('div', 'guide-body-box');
  gridLayer.hidden = true;
  groundLine.hidden = true;
  bodyGuideLayer.hidden = true;
  overlay.append(gridLayer, groundLine, bodyGuideLayer);
  stageFrame.append(canvas, overlay);
  stageWrap.append(stageFrame);

  const status = element('p', 'deck-status', 'Load a character bundle to enable the deck.');
  const stageColumn = element('div', 'stage-column');
  stageColumn.append(stageWrap, status);
  const controlRail = element('div', 'control-rail');
  controlRail.append(deckControls, viewControls, guideControls);
  const layout = element('div', 'deck-layout');
  layout.append(stageColumn, controlRail);

  const actionList = element('div', 'deck-actions');

  const slotPanel = element('section', 'slot-panel');
  slotPanel.append(element('h3', undefined, 'Slot try-on'));
  const slotList = element('div', 'slot-list');
  slotList.id = 'slot-list';
  const slotEntries = [];
  const addSlotGroup = (label, slots) => {
    const group = element('div', 'slot-group');
    group.append(element('h3', undefined, label));
    for (const slot of slots) {
      const labelNode = element('label', 'check');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.id = `slot-${slot}`;
      input.dataset.slot = slot;
      input.checked = false;
      input.disabled = true;
      labelNode.append(input, document.createTextNode(slot === 'vfx' ? 'VFX' : slot));
      slotEntries.push({ slot, input });
      group.append(labelNode);
    }
    slotList.append(group);
  };
  addSlotGroup('Body', BODY_SLOTS);
  addSlotGroup('Equipment', EQUIPMENT_SLOTS);
  addSlotGroup('VFX', ['vfx']);

  const whiteboxToggleLabel = element('label', 'check whitebox-toggle');
  const whiteboxToggle = document.createElement('input');
  whiteboxToggle.type = 'checkbox';
  whiteboxToggle.id = 'whitebox-toggle';
  whiteboxToggleLabel.append(whiteboxToggle, document.createTextNode('Whitebox'));
  slotPanel.append(slotList, whiteboxToggleLabel);

  panel.append(heading, layout, actionList, slotPanel);
  root.append(panel);

  const controlNodes = [
    playButton,
    stepButton,
    restartButton,
    speedSelect,
    zoomSelect,
    facingSelect,
    compareSelect,
    gridControl.input,
    groundControl.input,
    bodyControl.input,
  ];
  let deck = null;
  let whitebox = null;
  let slotState = null;
  let currentDiagnostics = null;
  let viewSource = null;
  let hideEquipment = false;
  let actionButtons = [];
  let suppressFrameRender = false;

  function elapsedSince(started) {
    if (!clock || started === null) return 0;
    return Math.max(0, clock() - started);
  }

  function setStageSize() {
    const mode = compareSelect.value;
    const size = mode === 'off'
      ? { width: STAGE_SIZE, height: STAGE_SIZE }
      : comparisonCanvasSize(mode);
    const zoom = deck?.state.zoom ?? DEFAULT_ZOOM;
    if (stageCanvas.width !== size.width) stageCanvas.width = size.width;
    if (stageCanvas.height !== size.height) stageCanvas.height = size.height;
    if (canvas.width !== size.width * zoom) canvas.width = size.width * zoom;
    if (canvas.height !== size.height * zoom) canvas.height = size.height * zoom;
    canvas.style.width = `${size.width * zoom}px`;
    canvas.style.height = `${size.height * zoom}px`;
    stageFrame.style.width = `${size.width * zoom}px`;
    stageFrame.style.height = `${size.height * zoom}px`;
    overlay.style.width = `${STAGE_SIZE * zoom}px`;
    overlay.style.height = `${STAGE_SIZE * zoom}px`;
    for (const line of gridLines) {
      if (line.axis === 'vertical') line.node.style.left = `${line.position * zoom}px`;
      else line.node.style.top = `${line.position * zoom}px`;
    }
    groundLine.style.top = `${guideGeometry.ground.y * zoom}px`;
    bodyGuideLayer.style.left = `${guideGeometry.bodyGuide.x * zoom}px`;
    bodyGuideLayer.style.top = `${guideGeometry.bodyGuide.y * zoom}px`;
    bodyGuideLayer.style.width = `${guideGeometry.bodyGuide.width * zoom}px`;
    bodyGuideLayer.style.height = `${guideGeometry.bodyGuide.height * zoom}px`;
  }

  function renderOverlays() {
    gridLayer.hidden = !gridControl.input.checked;
    groundLine.hidden = !groundControl.input.checked;
    bodyGuideLayer.hidden = !bodyControl.input.checked;
  }

  function syncSlotControls() {
    const sourceBundle = slotState?.source ?? null;
    for (const entry of slotEntries) {
      const present = isSlotPresent(sourceBundle, entry.slot);
      const enabled = Boolean(deck) && present;
      entry.input.disabled = !enabled;
      entry.input.checked = enabled && !(slotState?.disabled?.has(entry.slot) ?? false);
      entry.input.title = present ? '' : SLOT_ABSENT_TITLE;
    }
    whiteboxToggle.disabled = !deck;
    whiteboxToggle.checked = hideEquipment;
  }

  function syncControls() {
    if (!deck) {
      for (const node of controlNodes) node.disabled = true;
      playButton.textContent = 'Play';
      playButton.setAttribute('aria-pressed', 'false');
      status.textContent = 'Load a character bundle to enable the deck.';
      for (const button of actionButtons) button.disabled = true;
      syncSlotControls();
      return;
    }
    for (const node of controlNodes) node.disabled = false;
    playButton.textContent = deck.state.playing ? 'Pause' : 'Play';
    playButton.setAttribute('aria-pressed', String(deck.state.playing));
    speedSelect.value = String(deck.state.speed);
    zoomSelect.value = String(deck.state.zoom);
    facingSelect.value = deck.state.facing;
    status.textContent = `${deck.state.selectedActionId} · frame ${deck.state.frameIndex + 1}/${deck.frameCount} · ${deck.state.speed}x`;
    for (const button of actionButtons) {
      button.disabled = false;
      button.setAttribute('aria-pressed', String(button.dataset.actionId === deck.state.selectedActionId));
    }
    syncSlotControls();
  }

  function drawCurrentFrame() {
    if (!deck || !context || !stageContext) return;
    const mode = compareSelect.value;
    const frame = deck.currentFrame;
    const baseFrame = mode !== 'off' && whitebox && frame
      ? whitebox.frames[deck.state.selectedActionId]?.frames[deck.state.frameIndex] ?? null
      : null;
    if (mode !== 'off' && baseFrame) {
      if (!deck.enabled) deck.draw(stageContext);
      drawComparison(stageContext, { mode, currentFrame: frame, baseFrame });
    } else {
      deck.draw(stageContext);
    }
    context.imageSmoothingEnabled = false;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(stageCanvas, 0, 0, canvas.width, canvas.height);
    renderOverlays();
  }

  function publishDiagnostics(bundle, loadMs) {
    const report = buildViewerDiagnostics({
      character: deck?.character ?? null,
      bundle,
      source: viewSource,
      extensions: (bundle?.actionExtensions || []).map((entry) => entry.id),
      loadMs,
    });
    currentDiagnostics = publishViewerDiagnostics(ownerDoc, report);
    return currentDiagnostics;
  }

  function renderActions() {
    actionList.replaceChildren();
    actionButtons = [];
    if (!deck) return;
    for (const group of deck.groups) {
      actionList.append(element('h3', undefined, group.label));
      for (const actionId of group.actionIds) {
        const button = element('button', 'deck-action', actionId);
        button.type = 'button';
        button.dataset.actionId = actionId;
        button.disabled = true;
        button.setAttribute('aria-pressed', String(actionId === deck.state.selectedActionId));
        button.addEventListener('click', () => {
          if (!deck) return;
          try {
            deck.selectAction(actionId);
            syncControls();
          } catch {
            syncControls();
          }
        });
        actionList.append(button);
        actionButtons.push(button);
      }
    }
  }

  function deckOptions() {
    return {
      ...options,
      onFrame: () => {
        if (!deck || suppressFrameRender) return;
        drawCurrentFrame();
        syncControls();
      },
    };
  }

  function load(nextInput, meta = {}) {
    const bundle = nextInput?.bundle ?? nextInput;
    if (!bundle) throw new Error('A character bundle is required');
    const source = meta.source !== undefined ? meta.source : null;
    const started = clock ? clock() : null;
    const nextDeck = createDeck(bundle, {
      ...deckOptions(),
      facing: facingSelect.value,
      hideEquipment,
    });
    const nextWhitebox = buildWhiteboxCharacter(bundle, { facing: facingSelect.value });
    const compileElapsed = elapsedSince(started);
    const totalLoadMs = (typeof meta.loadMs === 'number' && Number.isFinite(meta.loadMs)
      ? meta.loadMs
      : 0) + compileElapsed;
    deck?.pause();
    deck = nextDeck;
    whitebox = nextWhitebox;
    slotState = { source: bundle, derived: bundle, disabled: new Set() };
    viewSource = source;
    setStageSize();
    renderActions();
    syncSlotControls();
    renderOverlays();
    publishDiagnostics(bundle, totalLoadMs);
    options.onPhase?.('compiled');
    drawCurrentFrame();
    options.onPhase?.('drawn');
    syncControls();
    if (meta.autoPlay === true) {
      if (deck.state.selectedActionId !== 'idle') deck.selectAction('idle');
      deck.play();
      syncControls();
    }
    options.onPhase?.('enabled');
    return deck;
  }

  function rebuild(nextSlotState) {
    if (!nextSlotState) return;
    const previousAction = deck?.state.selectedActionId;
    const wasPlaying = deck?.state.playing ?? false;
    const previousZoom = deck?.state.zoom ?? DEFAULT_ZOOM;
    const previousSpeed = deck?.state.speed ?? 1;
    const started = clock ? clock() : null;
    const bundle = nextSlotState.derived;
    const nextDeck = createDeck(bundle, {
      ...deckOptions(),
      facing: facingSelect.value,
      hideEquipment,
    });
    nextDeck.setZoom(previousZoom);
    nextDeck.setSpeed(previousSpeed);
    const nextWhitebox = buildWhiteboxCharacter(bundle, { facing: facingSelect.value });
    const elapsed = elapsedSince(started);
    deck?.pause();
    slotState = nextSlotState;
    deck = nextDeck;
    whitebox = nextWhitebox;
    suppressFrameRender = true;
    try {
      if (previousAction && deck.actionIds.includes(previousAction)) {
        deck.selectAction(previousAction);
      }
      if (wasPlaying) deck.play();
    } finally {
      suppressFrameRender = false;
    }
    publishDiagnostics(bundle, elapsed);
    setStageSize();
    drawCurrentFrame();
    syncControls();
  }

  function applySlotToggle(slot, enabled) {
    if (!slotState) return;
    try {
      rebuild(setSlotEnabled(slotState, slot, enabled));
    } catch {
      syncSlotControls();
    }
  }

  playButton.addEventListener('click', () => {
    if (!deck) return;
    try {
      if (deck.state.playing) deck.pause();
      else deck.play();
    } catch {
      // Keep the current frame rendered when playback cannot start.
    }
    syncControls();
  });
  stepButton.addEventListener('click', () => {
    if (!deck) return;
    try {
      deck.step();
    } catch {
      // Keep the deck state unchanged.
    }
    syncControls();
  });
  restartButton.addEventListener('click', () => {
    if (!deck) return;
    try {
      deck.restart();
    } catch {
      // Keep the current frame rendered.
    }
    syncControls();
  });
  speedSelect.addEventListener('change', () => {
    if (!deck) return;
    try {
      deck.setSpeed(Number(speedSelect.value));
    } catch {
      speedSelect.value = String(deck.state.speed);
    }
    syncControls();
  });
  zoomSelect.addEventListener('change', () => {
    if (!deck) return;
    try {
      deck.setZoom(Number(zoomSelect.value));
      setStageSize();
      drawCurrentFrame();
    } catch {
      zoomSelect.value = String(deck.state.zoom);
    }
    syncControls();
  });
  facingSelect.addEventListener('change', () => {
    if (!deck || !slotState) return;
    const nextFacing = facingSelect.value === 'w' ? 'w' : 'e';
    try {
      const started = clock ? clock() : null;
      whitebox = buildWhiteboxCharacter(slotState.derived, { facing: nextFacing });
      deck.setFacing(nextFacing);
      publishDiagnostics(slotState.derived, elapsedSince(started));
      setStageSize();
      syncControls();
    } catch {
      facingSelect.value = deck.state.facing;
      syncControls();
    }
  });
  compareSelect.addEventListener('change', () => {
    if (!deck) return;
    try {
      setStageSize();
      drawCurrentFrame();
    } catch {
      // Keep the current compare mode.
    }
    syncControls();
  });
  for (const control of [gridControl.input, groundControl.input, bodyControl.input]) {
    control.addEventListener('change', () => renderOverlays());
  }
  for (const entry of slotEntries) {
    entry.input.addEventListener('change', () => applySlotToggle(entry.slot, entry.input.checked));
  }
  whiteboxToggle.addEventListener('change', () => {
    if (!deck || !slotState) return;
    const nextValue = whiteboxToggle.checked;
    hideEquipment = nextValue;
    try {
      rebuild(slotState);
    } catch {
      hideEquipment = !nextValue;
      whiteboxToggle.checked = !nextValue;
    }
  });

  setStageSize();
  renderOverlays();
  syncControls();
  if (input) load(input);
  return {
    element: panel,
    load,
    getDeck: () => deck,
    getDiagnostics: () => currentDiagnostics,
    getSlotState: () => slotState,
    getWhitebox: () => whitebox,
  };
}

function sortViewerFiles(files) {
  return [...files].sort((a, b) => {
    const left = a.webkitRelativePath || a.name || '';
    const right = b.webkitRelativePath || b.name || '';
    if (left < right) return -1;
    if (left > right) return 1;
    return 0;
  });
}

async function walkDroppedEntry(entry, path, collected) {
  if (entry.isFile) {
    const file = await new Promise((resolve, reject) => entry.file(resolve, reject));
    if (path) {
      try {
        Object.defineProperty(file, 'webkitRelativePath', { value: path });
      } catch {
        collected.push(file);
        return;
      }
    }
    collected.push(file);
    return;
  }
  if (!entry.isDirectory) return;
  const reader = entry.createReader();
  while (true) {
    const batch = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
    if (batch.length === 0) break;
    for (const child of batch) {
      await walkDroppedEntry(child, path ? `${path}/${child.name}` : child.name, collected);
    }
  }
}

async function collectDroppedFiles(transfer) {
  const items = transfer && transfer.items ? Array.from(transfer.items) : [];
  const captured = [];
  for (const item of items) {
    const entry = typeof item.webkitGetAsEntry === 'function' ? item.webkitGetAsEntry() : null;
    if (entry) {
      captured.push({ entry });
    } else {
      const file = typeof item.getAsFile === 'function' ? item.getAsFile() : null;
      if (file) captured.push({ file });
    }
  }
  const fallbackFiles = captured.length === 0 && transfer && transfer.files
    ? Array.from(transfer.files)
    : [];
  const collected = [];
  for (const item of captured) {
    if (item.file) {
      collected.push(item.file);
    } else {
      await walkDroppedEntry(item.entry, item.entry.isDirectory ? item.entry.name : '', collected);
    }
  }
  return captured.length === 0 ? fallbackFiles : collected;
}

export function startViewer(doc = document) {
  const byId = (id) => doc.getElementById(id);
  const dropZone = byId('drop-zone');
  const fileInput = byId('file-input');
  const folderInput = byId('folder-input');
  const extensionInput = byId('extension-input');
  const statusOutput = byId('status');
  const bundleOutput = byId('bundle-id');
  const extensionOutput = byId('extension-ids');
  const pendingOutput = byId('pending-extensions');
  const showcaseSelect = byId('showcase-select');
  const toastOutput = byId('toast');
  const appRoot = byId('viewer-root');
  if (!appRoot) throw new Error('Missing viewer root');
  const app = mountViewerApp(appRoot, null, { doc });

  const clock = typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? () => performance.now()
    : null;
  const elapsedSince = (started) => (clock && started !== null ? Math.max(0, clock() - started) : 0);
  let currentInput = null;
  let currentSource = null;
  let pendingExtensionFiles = [];
  let queuedExtensionFiles = [];
  let failureKind = 'character';
  let toastTimer = null;

  const showcaseEntries = Array.from(SHOWCASE_ENTRIES || []);
  if (showcaseSelect) {
    showcaseSelect.replaceChildren();
    for (const entry of showcaseEntries) {
      const option = document.createElement('option');
      option.value = entry.id;
      option.textContent = entry.label;
      showcaseSelect.append(option);
    }
  }

  const showToast = (message) => {
    if (!toastOutput) return;
    toastOutput.textContent = message;
    toastOutput.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastOutput.hidden = true;
      toastOutput.textContent = '';
      toastTimer = null;
    }, 4000);
    if (toastTimer && typeof toastTimer.unref === 'function') toastTimer.unref();
  };

  const renderLoaded = () => {
    bundleOutput.textContent = currentInput ? currentInput.bundle.id : 'none';
    extensionOutput.textContent = currentInput
      ? (currentInput.bundle.actionExtensions || []).map((entry) => entry.id).join(', ') || 'none'
      : 'none';
    pendingOutput.textContent = pendingExtensionFiles.map((file) => file.name).join(', ') || 'none';
  };

  const syncShowcaseSelection = () => {
    if (!showcaseSelect) return;
    const match = currentInput
      ? showcaseEntries.find((entry) => entry.bundle.id === currentInput.bundle.id)
      : null;
    showcaseSelect.value = match ? match.id : '';
  };

  const applyExtensions = async (files) => {
    failureKind = 'extension';
    const sorted = sortViewerFiles(files);
    if (!currentInput) {
      const retained = sortViewerFiles([...pendingExtensionFiles, ...sorted]);
      await loadViewerExtensions(retained);
      pendingExtensionFiles = retained;
      renderLoaded();
      return;
    }
    const started = clock ? clock() : null;
    const patch = await loadViewerExtensions(sorted);
    const combined = [
      ...(currentInput.bundle.actionExtensions || []),
      ...patch.bundlePatch.actionExtensions,
    ];
    const candidate = { ...currentInput.bundle, actionExtensions: combined };
    const result = validateV2Bundle(candidate);
    if (!result.ok) throw new V2ValidationError(result.issues);
    const nextInput = {
      bundle: candidate,
      diagnostics: [...currentInput.diagnostics, ...patch.diagnostics],
    };
    app.load(nextInput, { source: currentSource, loadMs: elapsedSince(started) });
    currentInput = nextInput;
    if (currentSource === 'showcase') {
      queuedExtensionFiles = sortViewerFiles([...queuedExtensionFiles, ...sorted]);
    }
    renderLoaded();
  };

  const applyCharacter = async (files, sourceHint) => {
    const sorted = sortViewerFiles(files);
    const queued = sortViewerFiles([...pendingExtensionFiles, ...queuedExtensionFiles]);
    const combined = queued.length > 0 ? sortViewerFiles([...sorted, ...queued]) : sorted;
    const source = sourceForFiles(combined, sourceHint);
    const started = clock ? clock() : null;
    const input = combined.length === 1 && (combined[0].name || '').toLowerCase().endsWith('.zip')
      ? await loadViewerZip(combined[0])
      : await loadViewerFiles(combined);
    app.load(input, { source, loadMs: elapsedSince(started) });
    currentInput = input;
    currentSource = source;
    pendingExtensionFiles = [];
    queuedExtensionFiles = [];
    showcaseSelect.value = '';
    renderLoaded();
  };

  const isPlainJsonFiles = (files) => files.length > 0 && files.every((file) =>
    !file.webkitRelativePath && (file.name || '').toLowerCase().endsWith('.json'));

  const isExtensionJsonFile = async (file) => {
    try {
      const value = JSON.parse(await file.text());
      return value !== null
        && typeof value === 'object'
        && !Array.isArray(value)
        && value.schemaVersion === 'pxs-action-ext/2.0';
    } catch {
      return false;
    }
  };

  const sourceForFiles = (files, hint) => {
    if (hint === 'folder') return 'folder';
    if (files.some((file) =>
      typeof file.webkitRelativePath === 'string' && file.webkitRelativePath.length > 0)) {
      return 'folder';
    }
    const zipCount = files.filter((file) =>
      (file.name || '').toLowerCase().endsWith('.zip')).length;
    if (zipCount === 1) return 'zip';
    return 'file';
  };

  const routeFiles = async (files, sourceHint) => {
    failureKind = 'character';
    const list = Array.from(files || []);
    if (list.length === 0) return;
    if (isPlainJsonFiles(list)) {
      const extensionFiles = [];
      const characterFiles = [];
      for (const file of list) {
        if (await isExtensionJsonFile(file)) extensionFiles.push(file);
        else characterFiles.push(file);
      }
      if (characterFiles.length > 0) {
        await applyCharacter([...characterFiles, ...extensionFiles], sourceHint);
        return;
      }
      await applyExtensions(extensionFiles);
      return;
    }
    await applyCharacter(list, sourceHint);
  };

  const run = async (action) => {
    failureKind = 'character';
    statusOutput.textContent = 'Loading';
    try {
      await action();
      statusOutput.textContent = 'Loaded';
    } catch (error) {
      statusOutput.textContent = currentInput ? 'Loaded' : 'Ready';
      showToast(viewerErrorMessage(error, failureKind));
      renderLoaded();
    } finally {
      failureKind = 'character';
    }
  };

  const loadShowcaseEntry = async (entry) => {
    const started = clock ? clock() : null;
    try {
      let bundle = entry.bundle;
      let diagnostics = [];
      const carried = currentSource === 'showcase' && currentInput
        ? currentInput.bundle.actionExtensions || []
        : [];
      if (pendingExtensionFiles.length > 0) {
        const patch = await loadViewerExtensions(pendingExtensionFiles);
        bundle = {
          ...entry.bundle,
          actionExtensions: [
            ...(entry.bundle.actionExtensions || []),
            ...carried,
            ...patch.bundlePatch.actionExtensions,
          ],
        };
        diagnostics = patch.diagnostics;
      } else if (carried.length > 0) {
        bundle = {
          ...entry.bundle,
          actionExtensions: [...(entry.bundle.actionExtensions || []), ...carried],
        };
      }
      const input = { bundle, diagnostics };
      app.load(input, {
        source: 'showcase',
        loadMs: elapsedSince(started),
        autoPlay: true,
      });
      currentInput = input;
      currentSource = 'showcase';
      pendingExtensionFiles = [];
      if (showcaseSelect) showcaseSelect.value = entry.id;
      statusOutput.textContent = 'Loaded';
      renderLoaded();
    } catch (error) {
      statusOutput.textContent = currentInput ? 'Loaded' : 'Ready';
      showToast(viewerErrorMessage(error, 'character'));
      syncShowcaseSelection();
      renderLoaded();
    }
  };

  fileInput.addEventListener('change', () => {
    const files = Array.from(fileInput.files || []);
    fileInput.value = '';
    void run(() => routeFiles(files, 'file'));
  });
  folderInput.addEventListener('change', () => {
    const files = Array.from(folderInput.files || []);
    folderInput.value = '';
    void run(() => routeFiles(files, 'folder'));
  });
  extensionInput.addEventListener('change', () => {
    const files = Array.from(extensionInput.files || []);
    extensionInput.value = '';
    void run(() => applyExtensions(files));
  });
  dropZone.addEventListener('dragover', (event) => {
    event.preventDefault();
    dropZone.classList.add('drag-over');
  });
  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('drag-over');
  });
  dropZone.addEventListener('drop', (event) => {
    event.preventDefault();
    dropZone.classList.remove('drag-over');
    void run(async () => {
      const files = await collectDroppedFiles(event.dataTransfer);
      await routeFiles(files);
    });
  });
  if (showcaseSelect) {
    showcaseSelect.addEventListener('change', () => {
      const entry = showcaseEntries.find((candidate) => candidate.id === showcaseSelect.value);
      if (!entry) return;
      void loadShowcaseEntry(entry);
    });
  }

  if (showcaseEntries.length > 0) {
    void loadShowcaseEntry(showcaseEntries[0]);
  } else {
    renderLoaded();
    if (showcaseSelect) showcaseSelect.value = '';
  }
  return app;
}
